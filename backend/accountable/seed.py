"""The sample data, and `python -m accountable.seed [--yes] [--bulk N]`.

The data is built for a given day from a fixed random seed, so it comes out the
same every time it's loaded on the same day, with every date set relative to
that day. Loading it empties the four tables and fills them in one transaction,
so it works while the app is running.

All sample times fall before today, so loading twice on one day gives the same data.
"""

from __future__ import annotations

import argparse
import calendar
import random
import sys
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta

from faker import Faker
from sqlalchemy import Engine, delete, insert

from accountable import config, db, seed_catalog
from accountable.deals import USUAL_PROBABILITY, furthest, stage_change_text
from accountable.tables import OPEN_STAGES, activities, contacts, deals, organizations

SEED = 2026
PROMPT = "This replaces all your data with the sample data. Type yes to continue: "

# Won deals in each of the last 12 months, oldest first: at least one a month, rising gently.
WON_BY_MONTH = [2, 3, 2, 3, 3, 4, 3, 4, 4, 4, 5, 3]
WON_MONTHLY_START = 52_000
WON_MONTHLY_RISE = 0.08
LOST_DEALS = 15
OPEN_BY_STAGE = {"new": 10, "qualified": 9, "proposal": 9, "negotiation": 7}
LATE_DAYS = [2, 4, 7, 9, 13]
STATUS_TARGETS = {"customer": 25, "qualified": 15}


@dataclass
class SampleData:
    organizations: list[dict] = field(default_factory=list)
    contacts: list[dict] = field(default_factory=list)
    deals: list[dict] = field(default_factory=list)
    activities: list[dict] = field(default_factory=list)


def at(day: date, hour: int, minute: int = 0) -> datetime:
    """A local time of day, in UTC, as the database keeps it."""
    return datetime.combine(day, time(hour, minute)).astimezone().astimezone(UTC)


class Builder:
    def __init__(self, today: date):
        self.today = today
        self.yesterday = today - timedelta(days=1)
        self.rng = random.Random(SEED)
        self.fake = Faker("en_US")
        self.fake.seed_instance(SEED)
        self.data = SampleData()

    # Helpers

    def work_time(self, day: date) -> datetime:
        hour, minute = self.rng.randint(8, 17), self.rng.choice([0, 5, 10, 15, 20, 30, 40, 45, 50])
        if day >= self.today:
            # Only on the 1st of a month, for this month's won deals: keep it before now.
            return at(self.today, 0, 1)
        return at(day, hour, minute)

    def day_between(self, first: date, last: date) -> date:
        if last <= first:
            return first
        return first + timedelta(days=self.rng.randint(0, (last - first).days))

    def months_ago(self, n: int) -> tuple[date, date]:
        """The first and last day of the calendar month `n` months before this one."""
        year, month = self.today.year, self.today.month - n
        while month < 1:
            month += 12
            year -= 1
        last = calendar.monthrange(year, month)[1]
        return date(year, month, 1), date(year, month, last)

    def value(self) -> int:
        """Between $2,000 and $150,000, mostly $8,000 to $60,000."""
        roll = self.rng.random()
        if roll < 0.08:
            raw = self.rng.uniform(2_000, 8_000)
        elif roll > 0.94:
            raw = self.rng.uniform(70_000, 150_000)
        else:
            raw = self.rng.uniform(8_000, 60_000)
        return max(2_000, min(150_000, int(round(raw / 100) * 100)))

    # Organizations and contacts

    def build_organizations(self) -> None:
        for i, (name, website, industry, notes) in enumerate(seed_catalog.ORGANIZATIONS, start=1):
            created = self.work_time(self.today - timedelta(days=self.rng.randint(380, 520)))
            self.data.organizations.append(
                {
                    "id": i,
                    "name": name,
                    "website": f"https://{website}",
                    "industry": industry,
                    "notes": notes or None,
                    "created_at": created,
                    "updated_at": created,
                }
            )

    def person(self, organization: dict | None, used: set[str]) -> dict:
        while True:
            first, last = self.fake.first_name(), self.fake.last_name()
            if f"{first} {last}" not in used:
                used.add(f"{first} {last}")
                break
        domain = (
            organization["website"].removeprefix("https://")
            if organization
            else (seed_catalog.CONTACTS_WITHOUT_ORGANIZATION_DOMAIN)
        )
        created = self.work_time(self.today - timedelta(days=self.rng.randint(200, 370)))
        return {
            "id": len(self.data.contacts) + 1,
            "name": f"{first} {last}",
            "email": f"{first}.{last}@{domain}".lower().replace("'", ""),
            "phone": f"({self.rng.randint(201, 989)}) 555-01{self.rng.randint(0, 99):02d}",
            "job_title": self.rng.choice(seed_catalog.JOB_TITLES),
            "organization_id": organization["id"] if organization else None,
            "status": "lead",
            "created_at": created,
            "updated_at": created,
        }

    def build_contacts(self) -> None:
        used: set[str] = set()
        self.people_at: dict[int, list[dict]] = {}
        for organization in self.data.organizations:
            people = []
            for _ in range(self.rng.choice([2, 3, 3, 3])):
                person = self.person(organization, used)
                self.data.contacts.append(person)
                people.append(person)
            self.people_at[organization["id"]] = people
        self.loners = []
        for _ in range(4):
            person = self.person(None, used)
            self.data.contacts.append(person)
            self.loners.append(person)

    # Deals

    def deal_names(self, count: int) -> list[tuple[str, str]]:
        """`count` (industry, deal name) pairs, spread across the industries."""
        pairs = [(industry, name) for industry, names in seed_catalog.DEAL_NAMES.items() for name in names]
        self.rng.shuffle(pairs)
        return pairs[:count]

    def place(self, industry: str, regular: float = 0.65) -> tuple[dict | None, dict | None]:
        """An organization in the industry, and its main contact for a deal."""
        choices = [o for o in self.data.organizations if o["industry"] == industry]
        organization = self.rng.choice(choices)
        people = self.people_at[organization["id"]]
        contact = people[0] if self.rng.random() < regular else self.rng.choice(people)
        return organization, contact

    def path_to(self, stage: str, skip_chance: float = 0.15) -> list[str]:
        """The stages a deal went through to reach an open stage, or Won, sometimes skipping one."""
        order = ["new", "qualified", "proposal", "negotiation", "won"]
        path = order[: order.index(stage) + 1]
        if len(path) > 2 and self.rng.random() < skip_chance:
            path.pop(self.rng.randint(1, len(path) - 2))
        return path

    def add_deal(
        self,
        name: str,
        organization: dict | None,
        contact: dict | None,
        path: list[str],
        value: int,
        close_date: date,
        created: date,
        last_change: date,
    ) -> dict:
        stage = path[-1]
        created_at = self.work_time(created)
        # Each stage change after the one before, the last one on `last_change`.
        steps = len(path) - 1
        days = sorted(self.day_between(created, last_change) for _ in range(max(steps - 1, 0)))
        days.append(last_change)
        changes = []
        previous = created_at
        for i in range(steps):
            moment = max(self.work_time(days[i]), previous + timedelta(minutes=30))
            changes.append((path[i], path[i + 1], moment))
            previous = moment
        reached = "new"
        for step in path:
            reached = furthest(reached, step)
        probability = USUAL_PROBABILITY[stage]
        if stage in OPEN_STAGES and stage != "new" and self.rng.random() < 0.15:
            probability = max(5, min(95, probability + self.rng.choice([-10, -5, 5, 10])))
        deal = {
            "id": len(self.data.deals) + 1,
            "name": name,
            "organization_id": organization["id"] if organization else None,
            "contact_id": contact["id"] if contact else None,
            "stage": stage,
            "value": value,
            "probability": probability,
            "close_date": close_date,
            "position": 0,
            "furthest_stage": reached,
            "created_at": created_at,
            "updated_at": changes[-1][2] if changes else created_at,
        }
        self.data.deals.append(deal)
        for from_stage, to_stage, moment in changes:
            self.add_activity(
                type="stage_change",
                deal=deal,
                description=stage_change_text(from_stage, to_stage),
                happened_at=moment,
                from_stage=from_stage,
                to_stage=to_stage,
            )
        return deal

    def build_deals(self) -> None:
        total = sum(WON_BY_MONTH) + LOST_DEALS + sum(OPEN_BY_STAGE.values())
        names = self.deal_names(total)
        # A couple of deals with no organization, and a couple with no main contact.
        no_organization = {3, 47}
        no_contact = {12, 71}

        def where(i: int, industry: str, regular: float = 0.65) -> tuple[dict | None, dict | None]:
            organization, contact = self.place(industry, regular)
            if i in no_organization:
                return None, self.loners[i % len(self.loners)]
            if i in no_contact:
                return organization, None
            return organization, contact

        i = 0
        # Won, over the last 12 months: each month's revenue rises gently, and
        # this month's is about half a month's, so far.
        for months_back, count in zip(range(11, -1, -1), WON_BY_MONTH):
            first, last = self.months_ago(months_back)
            target = WON_MONTHLY_START * (1 + WON_MONTHLY_RISE * (11 - months_back)) * self.rng.uniform(0.9, 1.1)
            if months_back == 0:
                last = max(first, self.yesterday)
                target *= 0.55
            shares = [self.rng.uniform(0.6, 1.4) for _ in range(count)]
            for share in shares:
                industry, name = names[i]
                organization, contact = where(i, industry, regular=0.9)
                close = self.day_between(first, last)
                created = close - timedelta(days=self.rng.randint(25, 90))
                value = max(2_000, min(150_000, round(target * share / sum(shares) / 100) * 100))
                self.add_deal(name, organization, contact, self.path_to("won", 0.3), value, close, created, close)
                i += 1
        # Lost, at whichever stage they got to.
        for _ in range(LOST_DEALS):
            industry, name = names[i]
            organization, contact = where(i, industry)
            close = self.today - timedelta(days=self.rng.randint(3, 350))
            reached = self.rng.choices(["new", "qualified", "proposal", "negotiation"], weights=[2, 4, 5, 4])[0]
            created = close - timedelta(days=self.rng.randint(20, 80))
            self.add_deal(
                name, organization, contact, self.path_to(reached) + ["lost"], self.value(), close, created, close
            )
            i += 1
        # Open, closing over the next 4 months, with a few running late.
        late_slots = {k: days for k, days in zip([2, 11, 19, 27, 31], LATE_DAYS)}
        open_index = 0
        for stage, count in OPEN_BY_STAGE.items():
            for _ in range(count):
                industry, name = names[i]
                organization, contact = where(i, industry)
                if open_index in late_slots:
                    close = self.today - timedelta(days=late_slots[open_index])
                    created = close - timedelta(days=self.rng.randint(40, 80))
                else:
                    close = self.today + timedelta(days=self.rng.randint(5, 120))
                    created = self.today - timedelta(days=self.rng.randint(12, 110))
                last_change = self.day_between(created + timedelta(days=1), self.yesterday)
                self.add_deal(
                    name, organization, contact, self.path_to(stage), self.value(), close, created, last_change
                )
                i += 1
                open_index += 1
        self.number_columns()

    def number_columns(self) -> None:
        """Each column's order: open columns newest first, Won and Lost by close date, latest first."""
        for stage in ("new", "qualified", "proposal", "negotiation", "won", "lost"):
            column = [d for d in self.data.deals if d["stage"] == stage]
            if stage in OPEN_STAGES:
                column.sort(key=lambda d: (d["created_at"], d["id"]), reverse=True)
            else:
                column.sort(key=lambda d: (d["close_date"], d["id"]), reverse=True)
            for position, deal in enumerate(column):
                deal["position"] = position

    # Statuses

    def build_statuses(self) -> None:
        """Won deals' main contacts are customers; then qualified contacts, then leads."""
        by_id = {c["id"]: c for c in self.data.contacts}
        customers = {d["contact_id"] for d in self.data.deals if d["stage"] == "won" and d["contact_id"]}
        others = [c for c in self.data.contacts if c["id"] not in customers]
        self.rng.shuffle(others)
        while len(customers) < STATUS_TARGETS["customer"] and others:
            customers.add(others.pop()["id"])
        for contact_id in customers:
            by_id[contact_id]["status"] = "customer"
        # Contacts on deals further along are the likeliest to be qualified.
        later = {d["contact_id"] for d in self.data.deals if d["stage"] in ("proposal", "negotiation")}
        others.sort(key=lambda c: c["id"] not in later)
        for contact in others[: STATUS_TARGETS["qualified"]]:
            contact["status"] = "qualified"

    # Activities

    def add_activity(
        self,
        *,
        type: str,
        description: str,
        happened_at: datetime,
        deal: dict | None = None,
        contact: dict | None = None,
        follow_up_date: date | None = None,
        done: bool = False,
        from_stage: str | None = None,
        to_stage: str | None = None,
    ) -> None:
        self.data.activities.append(
            {
                "id": len(self.data.activities) + 1,
                "type": type,
                "contact_id": contact["id"] if contact else None,
                "deal_id": deal["id"] if deal else None,
                "description": description,
                "from_stage": from_stage,
                "to_stage": to_stage,
                "happened_at": happened_at,
                "follow_up_date": follow_up_date,
                "done": done,
                "created_at": happened_at,
                "updated_at": happened_at,
            }
        )

    def wording(self, deal: dict | None, contact: dict | None, organization: dict | None) -> tuple[str, str]:
        kind = self.rng.choices(["call", "email", "note"], weights=[40, 35, 25])[0]
        templates = {"call": seed_catalog.CALLS, "email": seed_catalog.EMAILS, "note": seed_catalog.NOTES}[kind]
        usable = [t for t in templates if ("{first}" not in t or contact) and ("{deal}" not in t or deal)]
        template = self.rng.choice(usable)
        deal_name = deal["name"] if deal else ""
        if deal_name and not deal_name.split()[0].isupper():
            deal_name = deal_name[0].lower() + deal_name[1:]
        text = template.format(
            first=contact["name"].split()[0] if contact else "",
            deal=deal_name,
            industry=(organization["industry"] if organization else "local").lower(),
        )
        return kind, text

    def build_activities(self) -> None:
        orgs = {o["id"]: o for o in self.data.organizations}
        people = {c["id"]: c for c in self.data.contacts}
        window_start = self.today - timedelta(days=90)

        def log_on_deal(deal: dict, count: int) -> None:
            contact = people.get(deal["contact_id"])
            organization = orgs.get(deal["organization_id"])
            first = max(window_start, deal["created_at"].date())
            last = min(self.yesterday, deal["close_date"]) if deal["stage"] not in OPEN_STAGES else self.yesterday
            for _ in range(count):
                kind, text = self.wording(deal, contact, organization)
                self.add_activity(
                    type=kind, description=text, deal=deal, happened_at=self.work_time(self.day_between(first, last))
                )

        for deal in self.data.deals:
            if deal["stage"] in OPEN_STAGES:
                log_on_deal(deal, self.rng.randint(2, 5))
            elif deal["close_date"] >= window_start:
                log_on_deal(deal, self.rng.randint(1, 3))

        # On contacts, mostly the ones we already do business with.
        weights = {"customer": 4, "qualified": 3, "lead": 2}
        pool = self.data.contacts
        target = 264
        while len([a for a in self.data.activities if a["type"] != "stage_change"]) < target:
            contact = self.rng.choices(pool, weights=[weights[c["status"]] for c in pool])[0]
            kind, text = self.wording(None, contact, orgs.get(contact["organization_id"]))
            self.add_activity(
                type=kind,
                description=text,
                contact=contact,
                happened_at=self.work_time(self.day_between(window_start, self.yesterday)),
            )
        self.build_follow_ups(people)

    def build_follow_ups(self, people: dict[int, dict]) -> None:
        """About 8 overdue, 10 upcoming (two of them today), some further out and some done."""
        open_deals = [d for d in self.data.deals if d["stage"] in OPEN_STAGES]
        tasks = list(seed_catalog.FOLLOW_UPS)
        self.rng.shuffle(tasks)
        offsets = (
            [-12, -9, -6, -4, -3, -2, -1, -1]  # overdue
            + [0, 0, 1, 2, 3, 4, 4, 5, 6, 7]  # today and the next 7 days
            + [9, 12, 16, 21, 30, 44]  # further out
        )
        done = [-20, -15, -11, -8, -5, -3, -2, -1, 0, 2, -6, -9]
        plan = [(offset, False) for offset in offsets] + [(offset, True) for offset in done]
        for n, (offset, is_done) in enumerate(plan):
            kind, text = tasks[n % len(tasks)]
            due = self.today + timedelta(days=offset)
            logged = min(due, self.today) - timedelta(days=self.rng.randint(1, 9))
            if n % 5 < 3:
                deal = self.rng.choice(open_deals)
                self.add_activity(
                    type=kind,
                    description=text,
                    deal=deal,
                    happened_at=self.work_time(logged),
                    follow_up_date=due,
                    done=is_done,
                )
            else:
                contact = self.rng.choice(self.data.contacts)
                self.add_activity(
                    type=kind,
                    description=text,
                    contact=contact,
                    happened_at=self.work_time(logged),
                    follow_up_date=due,
                    done=is_done,
                )

    def build(self) -> SampleData:
        self.build_organizations()
        self.build_contacts()
        self.build_deals()
        self.build_statuses()
        self.build_activities()
        return self.data


def build(today: date) -> SampleData:
    """The sample data for `today`. The same day always gives the same data."""
    return Builder(today).build()


def add_bulk(data: SampleData, count: int, today: date) -> None:
    """`count` more records in each table, for the speed tests."""
    rng = random.Random(SEED + 1)
    fake = Faker("en_US")
    fake.seed_instance(SEED + 1)
    created = at(today - timedelta(days=30), 9)
    first_org = len(data.organizations) + 1
    for i in range(count):
        data.organizations.append(
            {
                "id": first_org + i,
                "name": f"{fake.company()} {i + 1}",
                "website": f"https://bulk{i + 1}.example.com",
                "industry": rng.choice(seed_catalog.INDUSTRIES),
                "notes": None,
                "created_at": created,
                "updated_at": created,
            }
        )
    org_ids = [o["id"] for o in data.organizations]
    first_contact = len(data.contacts) + 1
    for i in range(count):
        name = f"{fake.first_name()} {fake.last_name()}"
        data.contacts.append(
            {
                "id": first_contact + i,
                "name": name,
                "email": f"person{i + 1}@bulk.example.com",
                "phone": f"(555) 555-{i % 10000:04d}",
                "job_title": rng.choice(seed_catalog.JOB_TITLES),
                "organization_id": rng.choice(org_ids),
                "status": rng.choice(["lead", "qualified", "customer"]),
                "created_at": created,
                "updated_at": created,
            }
        )
    contact_ids = [c["id"] for c in data.contacts]
    names = [name for group in seed_catalog.DEAL_NAMES.values() for name in group]
    positions = {
        stage: max([d["position"] for d in data.deals if d["stage"] == stage], default=-1) + 1
        for stage in ("new", "qualified", "proposal", "negotiation", "won", "lost")
    }
    first_deal = len(data.deals) + 1
    for i in range(count):
        stage = rng.choices(
            ["new", "qualified", "proposal", "negotiation", "won", "lost"], weights=[25, 22, 20, 18, 9, 6]
        )[0]
        close = (
            today + timedelta(days=rng.randint(-10, 120))
            if stage in OPEN_STAGES
            else (today - timedelta(days=rng.randint(0, 80)))
        )
        data.deals.append(
            {
                "id": first_deal + i,
                "name": f"{rng.choice(names)} {i + 1}",
                "organization_id": rng.choice(org_ids),
                "contact_id": rng.choice(contact_ids),
                "stage": stage,
                "value": rng.randint(20, 1500) * 100,
                "probability": USUAL_PROBABILITY[stage],
                "close_date": close,
                "position": positions[stage],
                "furthest_stage": "won" if stage == "won" else rng.choice(["new", "qualified", "proposal"]),
                "created_at": created,
                "updated_at": created,
            }
        )
        positions[stage] += 1
    deal_ids = [d["id"] for d in data.deals]
    first_activity = len(data.activities) + 1
    for i in range(count):
        on_deal = rng.random() < 0.5
        moment = at(today - timedelta(days=rng.randint(1, 90)), rng.randint(8, 17))
        data.activities.append(
            {
                "id": first_activity + i,
                "type": rng.choice(["note", "call", "email"]),
                "contact_id": None if on_deal else rng.choice(contact_ids),
                "deal_id": rng.choice(deal_ids) if on_deal else None,
                "description": rng.choice(seed_catalog.EMAILS).format(first="them", deal="order", industry="local"),
                "from_stage": None,
                "to_stage": None,
                "happened_at": moment,
                "follow_up_date": None,
                "done": False,
                "created_at": moment,
                "updated_at": moment,
            }
        )


def load(engine: Engine, data: SampleData) -> None:
    """Empties the four tables and inserts `data`, in one transaction."""
    with engine.begin() as conn:
        for table in (activities, deals, contacts, organizations):
            conn.execute(delete(table))
        for table, rows in (
            (organizations, data.organizations),
            (contacts, data.contacts),
            (deals, data.deals),
            (activities, data.activities),
        ):
            if rows:
                conn.execute(insert(table), rows)


def reset(engine: Engine, bulk: int = 0) -> None:
    """Replaces all the data with the sample data for today, plus `bulk` records in each table."""
    today = config.today()
    data = build(today)
    if bulk:
        add_bulk(data, bulk, today)
    load(engine, data)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="npm run seed", description="Replace all the data in Accountable with the sample data."
    )
    parser.add_argument("--yes", action="store_true", help="don't ask first")
    parser.add_argument("--bulk", type=int, default=0, metavar="N", help="add N records to each table (for tests)")
    args = parser.parse_args(argv)

    if not args.yes:
        try:
            answer = input(PROMPT)
        except EOFError:
            answer = ""
        if answer.strip().lower() != "yes":
            print("Nothing changed.")
            return 1

    path = config.db_path()
    engine = db.make_engine(path)
    try:
        db.migrate(engine)
        reset(engine, bulk=args.bulk)
    finally:
        engine.dispose()
    print(f"Loaded the sample data into {path}. Refresh the browser to see it.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
