"""The sample business's words. Data only, so it's easy to change.

The business sells a general B2B mix: equipment, supplies, software licenses,
installation, maintenance contracts, training and consulting.
"""

INDUSTRIES = [
    "Manufacturing",
    "Healthcare",
    "Retail",
    "Logistics",
    "Construction",
    "Education",
    "Hospitality",
    "Financial services",
]

# (name, website, industry, notes). An empty note means none.
ORGANIZATIONS = [
    ("Kessler Tool & Die", "kesslertoolanddie.com", "Manufacturing",
     "Family-run machine shop, two plants. Buys tooling quarterly and pays on 30-day terms."),
    ("Redstone Fabrication", "redstonefab.com", "Manufacturing",
     "Steel fabrication for commercial builds. Safety audits every spring."),
    ("Alder Creek Plastics", "aldercreekplastics.com", "Manufacturing", ""),
    ("Pinecrest Medical Group", "pinecrestmedical.org", "Healthcare",
     "Six clinics across the county. Purchasing goes through a central committee that meets monthly."),
    ("Brightwater Health Partners", "brightwaterhealth.org", "Healthcare",
     "Expanding telehealth this year. Very careful about data handling, so send the security sheet early."),
    ("Riverbend Dental Care", "riverbenddental.com", "Healthcare",
     "Three practices. The owner signs off on anything over $10,000."),
    ("Maple Row Grocers", "maplerowgrocers.com", "Retail",
     "Eight stores and a central warehouse. Refits happen in January and July."),
    ("Oakridge Outfitters", "oakridgeoutfitters.com", "Retail",
     "Outdoor gear, 12 stores. Busy season is spring, so avoid installs from March to May."),
    ("Lantern Lane Books", "lanternlanebooks.com", "Retail", ""),
    ("Bluegate Freight", "bluegatefreight.com", "Logistics",
     "Regional trucking, about 60 vehicles. Fleet manager is the main decision maker."),
    ("Harbor Point Logistics", "harborpointlogistics.com", "Logistics",
     "Two warehouses by the port. Long-standing customer for maintenance contracts."),
    ("Northline Cold Storage", "northlinecold.com", "Logistics",
     "Temperature-controlled storage. Downtime is very costly for them, so plan work overnight."),
    ("Summit Ridge Builders", "summitridgebuilders.com", "Construction",
     "Residential and light commercial. Buys site equipment and safety training."),
    ("Granite & Main Contractors", "graniteandmain.com", "Construction",
     "General contractor, mostly public projects. Tenders need three quotes."),
    ("Cedar Valley Roofing", "cedarvalleyroofing.com", "Construction", ""),
    ("Westfield Community College", "westfieldcc.edu", "Education",
     "Budget year starts in July. IT and facilities buy separately."),
    ("Lakeview School District", "lakeviewschools.org", "Education",
     "Nine schools. Large orders need board approval, which meets on the third Tuesday."),
    ("Brookside Academy", "brooksideacademy.org", "Education",
     "Independent school, one campus. Quick decisions, small budgets."),
    ("Copperline Hotels", "copperlinehotels.com", "Hospitality",
     "Four boutique hotels. Refurbishes one property each winter."),
    ("Seaside Inn Group", "seasideinngroup.com", "Hospitality",
     "Coastal inns, very seasonal. Best time to talk is October to February."),
    ("Juniper Table Restaurants", "junipertable.com", "Hospitality", ""),
    ("Fairmount Credit Union", "fairmountcu.org", "Financial services",
     "Five branches. Everything goes through a vendor security review."),
    ("Ironbridge Insurance", "ironbridgeinsurance.com", "Financial services",
     "Regional insurer, head office plus three branches. Prefers annual contracts."),
    ("Keystone Wealth Partners", "keystonewealth.com", "Financial services",
     "Small advisory firm. Interested in training and software licenses."),
]

JOB_TITLES = [
    "Operations Manager",
    "Purchasing Manager",
    "Facilities Director",
    "IT Manager",
    "Office Manager",
    "Procurement Lead",
    "Finance Director",
    "Plant Manager",
    "Fleet Manager",
    "Practice Manager",
    "Head of Facilities",
    "Site Manager",
    "Training Coordinator",
    "General Manager",
    "Chief Financial Officer",
    "Owner",
    "Warehouse Supervisor",
    "Project Manager",
    "Buyer",
    "Store Operations Lead",
]

# Deal names for each industry: equipment, supplies, licenses, installation,
# maintenance, training and consulting.
DEAL_NAMES = {
    "Manufacturing": [
        "Shop floor tablets", "CNC tooling supply", "Safety equipment order", "Cutting tools supply",
        "Welding consumables", "ERP consulting, phase 1", "Compressor maintenance plan", "Forklift operator training",
        "Quality inspection software", "Dust extraction install", "Spare parts contract", "Lean workshop series",
    ],
    "Healthcare": [
        "Patient check-in software", "Telehealth carts", "Lab supplies, annual", "Exam room equipment",
        "Imaging software licenses", "Water filtration units", "Staff scheduling licenses", "Sterilizer service plan",
        "Waiting room refit", "Compliance training", "Records digitization", "Clinic network upgrade",
    ],
    "Retail": [
        "POS terminals", "Security cameras install", "Checkout scanners", "Shelving and racking",
        "Cold storage monitoring", "Inventory audit consulting", "Loyalty app build", "Store Wi-Fi upgrade",
        "Signage refresh", "Handheld scanners", "Staff training, holiday season", "HVAC maintenance plan",
    ],
    "Logistics": [
        "Fleet GPS trackers", "Loading dock sensors", "Warehouse shelving install", "Pallet jack service plan",
        "Conveyor maintenance", "Forklift fleet service contract", "Dock doors repair", "Route planning licenses",
        "Driver safety training", "Barcode printers", "Yard management consulting", "Battery chargers, 20 units",
    ],
    "Construction": [
        "Site safety training", "Scaffolding purchase", "Site office cabins", "Equipment rental plan",
        "Generator rental", "Crane hire, spring", "Project management licenses", "Tool tracking tags",
        "Hi-vis and PPE supply", "Site security cameras", "Drone survey service", "Estimating software",
    ],
    "Education": [
        "Classroom laptops", "Library laptops refresh", "Classroom projectors", "Smartboards",
        "Tablet rollout", "Campus Wi-Fi upgrade", "Learning platform licenses", "Lab equipment refresh",
        "Teacher training days", "Printer fleet lease", "Gym equipment", "Cafeteria equipment service",
    ],
    "Hospitality": [
        "Lobby kiosk pilot", "Uniform supply contract", "Front desk software", "Housekeeping carts",
        "Smart thermostats", "Linen service contract", "Conference AV kit", "Kitchen equipment service",
        "Guest Wi-Fi upgrade", "Uniforms, annual", "Hospitality training", "Laundry machines install",
    ],
    "Financial services": [
        "Branch printers lease", "Network refresh", "Card readers upgrade", "Server room upgrade",
        "Staff training, Q1", "Printer fleet lease", "Payroll consulting", "Document scanning service",
        "Security awareness training", "Desk phones upgrade", "Backup and recovery licenses", "Branch signage",
    ],
}

# What gets logged. {first} is the contact's first name, {deal} the deal's name,
# and {industry} the organization's industry, in lower case.
CALLS = [
    "Called {first} about the {deal}. They want a revised quote with delivery split over two months.",
    "Left a voicemail for {first} about the spring order.",
    "Spoke with {first}. Budget is approved, waiting on sign-off from finance.",
    "Walked {first} through the maintenance plan options. Leaning towards the annual contract.",
    "Quick call with {first} to confirm the install date.",
    "{first} asked for references from a similar {industry} customer.",
    "Discussed volume pricing with {first}. They asked us to hold the price until the end of the month.",
    "Intro call with {first}. Their current supplier contract ends in the spring.",
    "Checked how the rollout went. {first} is happy and mentioned a second site.",
    "{first} raised a concern about lead times. Promised an update by Friday.",
    "Went through the revised quote with {first}. Delivery to be split over two months.",
    "Called {first} to go over the training dates. Two sessions work better for them than one long day.",
    "{first} wants to see the equipment working before committing. Offered a site demo.",
    "Talked through the {deal} scope with {first}. Installation needs to happen outside opening hours.",
    "Called their office about the {deal}. Will try again next week.",
    "Call with the operations team about delivery windows. Mornings work best.",
    "Phoned to confirm the order quantities before we send the final quote.",
]

EMAILS = [
    "Sent the quote and the product sheet to {first}.",
    "Emailed {first} the revised pricing with the volume discount.",
    "Sent the contract for signature.",
    "Followed up on the proposal for the {deal}. No reply yet.",
    "Sent a case study from a similar {industry} customer.",
    "Emailed the training dates for next month.",
    "Sent the installation checklist to {first}.",
    "Shared the warranty terms and the service plan options.",
    "Sent a thank-you note and the onboarding guide.",
    "Asked {first} for the delivery address and a site contact.",
    "Sent the maintenance plan and the price sheet.",
    "Replied to {first}'s questions about support hours.",
]

NOTES = [
    "Budget approved for next quarter. Decision after their board meeting.",
    "{first} prefers email to calls, and is best reached before 10am.",
    "Competitor quoted about 8% lower, but without installation.",
    "They're cutting down on suppliers this year. Good chance to bundle maintenance.",
    "The decision maker is the operations director, not {first}.",
    "Site visit went well. Need to measure the loading area before quoting.",
    "Asked about paying over 12 months. Check with finance.",
    "Renewal comes up in March. Worth raising the service plan before then.",
    "Trial units arrived. Feedback due in two weeks.",
    "Paperwork is with their procurement team.",
    "Met {first} at the trade show. Interested in the {deal}.",
    "They had trouble with their last supplier's support. Lead with our response times.",
]

# Tasks, for activities with a follow-up date.
FOLLOW_UPS = [
    ("call", "Ask about the budget for the spring order"),
    ("email", "Send the updated quote with the volume discount"),
    ("call", "Chase the signed order form"),
    ("email", "Send the revised training dates"),
    ("call", "Confirm the install date with the site manager"),
    ("call", "Confirm pricing for all locations"),
    ("email", "Send the contract for signature"),
    ("call", "Intro call with the new IT lead"),
    ("note", "Book demo units for the site visit"),
    ("call", "Walk through the renewal terms"),
    ("call", "Check how the trial is going"),
    ("email", "Send the maintenance schedule for next year"),
    ("call", "Follow up on the proposal"),
    ("email", "Send references from similar customers"),
    ("note", "Prepare the quote for the second site"),
    ("call", "Book the kick-off meeting"),
]

CONTACTS_WITHOUT_ORGANIZATION_DOMAIN = "gmail.com"
