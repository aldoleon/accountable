/* Shared by the three mockups in docs/mockups/: the sample figures, formats,
   icons, a small screen switcher and the line and bar charts.
   Mockups only. Today is Friday, Dec 11, 2026, and the figures follow docs/spec.md. */
(function () {
  'use strict';

  const TODAY = new Date(2026, 11, 11);
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);

  const STAGES = [
    { key: 'new', name: 'New', color: '#06D6A0', fill: '#06D6A0', onFill: '#073B4C', prob: 10, open: true },
    { key: 'qualified', name: 'Qualified', color: '#FFC145', fill: '#FFC145', onFill: '#073B4C', prob: 25, open: true },
    { key: 'proposal', name: 'Proposal', color: '#F78C6B', fill: '#F78C6B', onFill: '#073B4C', prob: 50, open: true },
    { key: 'negotiation', name: 'Negotiation', color: '#118AB2', fill: '#0E789A', onFill: '#FFFFFF', prob: 75, open: true },
    { key: 'won', name: 'Won', color: '#073B4C', fill: '#073B4C', onFill: '#FFFFFF', prob: 100, open: false },
    { key: 'lost', name: 'Lost', color: '#8FA3AA', fill: '#8FA3AA', onFill: '#073B4C', prob: 0, open: false },
  ];

  // [deal, organization, value in dollars, close date], in board order.
  const DEALS = {
    new: [
      ['Lobby kiosk pilot', 'Copperline Hotels', 9500, '2027-01-22'],
      ['Site safety training', 'Summit Ridge Builders', 8400, '2026-12-04'],
      ['Shop floor tablets', 'Kessler Tool & Die', 22800, '2027-01-30'],
      ['Inventory audit consulting', 'Maple Row Grocers', 14000, '2027-02-05'],
      ['Patient check-in software', 'Pinecrest Medical Group', 31500, '2027-03-01'],
      ['Fleet GPS trackers', 'Bluegate Freight', 18200, '2027-02-12'],
      ['Branch printers lease', 'Fairmount Credit Union', 12600, '2027-01-15'],
      ['Library laptops refresh', 'Westfield Community College', 27000, '2027-03-12'],
      ['Loading dock sensors', 'Harbor Point Logistics', 16500, '2027-02-26'],
      ['Uniform supply contract', 'Seaside Inn Group', 25500, '2027-04-02'],
    ],
    qualified: [
      ['POS terminals, 12 stores', 'Oakridge Outfitters', 38400, '2027-01-20'],
      ['CNC tooling supply', 'Redstone Fabrication', 21300, '2026-12-02'],
      ['Network refresh, 3 branches', 'Ironbridge Insurance', 44000, '2027-02-18'],
      ['Telehealth carts', 'Brightwater Health Partners', 29600, '2027-01-28'],
      ['Warehouse shelving install', 'Harbor Point Logistics', 33900, '2027-02-09'],
      ['Front desk software', 'Copperline Hotels', 17800, '2027-01-08'],
      ['Classroom projectors', 'Lakeview School District', 19500, '2027-03-05'],
      ['Cold storage monitoring', 'Maple Row Grocers', 23000, '2027-02-02'],
      ['Equipment rental plan', 'Granite & Main Contractors', 15000, '2027-01-16'],
    ],
    proposal: [
      ['Classroom laptops, 300 units', 'Lakeview School District', 96000, '2027-01-29'],
      ['Security cameras install', 'Oakridge Outfitters', 22600, '2026-12-07'],
      ['HVAC maintenance plan', 'Seaside Inn Group', 18500, '2026-12-18'],
      ['Pallet jack service plan', 'Bluegate Freight', 27400, '2027-01-12'],
      ['Lab supplies, annual', 'Pinecrest Medical Group', 31200, '2027-01-22'],
      ['ERP consulting, phase 1', 'Kessler Tool & Die', 48000, '2027-02-15'],
      ['Card readers upgrade', 'Fairmount Credit Union', 14300, '2027-01-06'],
      ['Scaffolding purchase', 'Summit Ridge Builders', 36800, '2027-02-03'],
      ['Housekeeping carts', 'Copperline Hotels', 23200, '2027-01-19'],
    ],
    negotiation: [
      ['Network refresh', 'Fairmount Credit Union', 52000, '2026-12-19'],
      ['Site office cabins', 'Granite & Main Contractors', 68000, '2026-11-28'],
      ['Safety equipment order', 'Redstone Fabrication', 19800, '2026-12-09'],
      ['Imaging software licenses', 'Brightwater Health Partners', 61500, '2027-01-14'],
      ['Staff training, Q1', 'Ironbridge Insurance', 12400, '2026-12-22'],
      ['Conveyor maintenance', 'Harbor Point Logistics', 38700, '2027-01-09'],
      ['Smart thermostats, 40 rooms', 'Seaside Inn Group', 24000, '2026-12-30'],
    ],
    won: [
      ['Forklift fleet service contract', 'Harbor Point Logistics', 41200, '2026-12-10'],
      ['Shelving and racking', 'Maple Row Grocers', 9850, '2026-12-08'],
      ['Uniforms, annual', 'Copperline Hotels', 13200, '2026-12-03'],
      ['Exam room equipment', 'Pinecrest Medical Group', 38500, '2026-11-24'],
      ['Tablet rollout', 'Westfield Community College', 26400, '2026-11-19'],
      ['Printer fleet lease', 'Ironbridge Insurance', 17900, '2026-11-12'],
      ['Dock doors repair', 'Bluegate Freight', 11300, '2026-11-06'],
      ['Cutting tools supply', 'Kessler Tool & Die', 27500, '2026-11-03'],
      ['Server room upgrade', 'Fairmount Credit Union', 44600, '2026-10-28'],
      ['Linen service contract', 'Seaside Inn Group', 15800, '2026-10-21'],
      ['Water filtration units', 'Brightwater Health Partners', 22300, '2026-10-14'],
      ['Generator rental', 'Summit Ridge Builders', 18900, '2026-10-09'],
      ['Smartboards, 20 rooms', 'Lakeview School District', 16800, '2026-10-02'],
      ['Welding consumables', 'Redstone Fabrication', 21100, '2026-09-25'],
      ['Checkout scanners', 'Oakridge Outfitters', 26200, '2026-09-16'],
    ],
    lost: [
      ['Loyalty app build', 'Maple Row Grocers', 34000, '2026-11-30'],
      ['Crane hire, spring', 'Granite & Main Contractors', 28500, '2026-11-10'],
      ['Conference AV kit', 'Copperline Hotels', 12300, '2026-10-16'],
      ['Payroll consulting', 'Ironbridge Insurance', 22000, '2026-09-29'],
    ],
  };

  const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

  const board = STAGES.map((s) => {
    const cards = DEALS[s.key].map(([name, org, value, close]) => {
      const late = s.open ? Math.max(0, Math.round((TODAY - parseDate(close)) / 86400000)) : 0;
      return { name, org, value, close, prob: s.prob, late };
    });
    return { ...s, cards, value: sum(cards.map((c) => c.value)), expected: sum(cards.map((c) => (c.value * c.prob) / 100)) };
  });
  const openCols = board.filter((c) => c.open);
  const totals = {
    openValue: sum(openCols.map((c) => c.value)),
    expected: sum(openCols.map((c) => c.expected)),
    openDeals: sum(openCols.map((c) => c.cards.length)),
    late: sum(openCols.map((c) => c.cards.filter((x) => x.late).length)),
  };

  // The last 12 months: January to December 2026, December so far.
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const wonRevenue = [46500, 58200, 41800, 79400, 66000, 88750, 72300, 98900, 96200, 118400, 121600, 64250];
  const wonCount = [2, 3, 2, 4, 3, 4, 3, 4, 4, 5, 5, 3];
  const lostCount = 15;

  // Deals created in the last 12 months, by the furthest stage they reached.
  const funnelRaw = [['new', 2168400, 84], ['qualified', 1918900, 71], ['proposal', 1602400, 59], ['negotiation', 1206400, 47], ['won', 812000, 36]];
  const funnel = funnelRaw.map(([key, value, deals], i) => {
    const s = STAGES.find((x) => x.key === key);
    return { ...s, value, deals, share: i ? Math.round((value / funnelRaw[i - 1][1]) * 100) : 100 };
  });

  const followUps = [
    { group: 'overdue', type: 'call', text: 'Ask about the budget for the spring order', record: 'Sofia Alvarez', due: '2026-11-27' },
    { group: 'overdue', type: 'email', text: 'Send the updated quote with the volume discount', record: 'CNC tooling supply', due: '2026-12-02' },
    { group: 'overdue', type: 'call', text: 'Chase the signed order form', record: 'Safety equipment order', due: '2026-12-04' },
    { group: 'overdue', type: 'email', text: 'Send the revised training dates', record: 'Hannah Kim', due: '2026-12-08' },
    { group: 'overdue', type: 'call', text: 'Confirm the install date with the site manager', record: 'Warehouse shelving install', due: '2026-12-10' },
    { group: 'today', type: 'call', text: 'Confirm pricing for all 12 stores', record: 'POS terminals, 12 stores', due: '2026-12-11' },
    { group: 'week', type: 'email', text: 'Send the contract for signature', record: 'Network refresh', due: '2026-12-14' },
    { group: 'week', type: 'call', text: 'Intro call with the new IT lead', record: 'Diego Santos', due: '2026-12-15' },
    { group: 'week', type: 'note', text: 'Book demo units for the ward visit', record: 'Telehealth carts', due: '2026-12-17' },
    { group: 'week', type: 'call', text: 'Walk through the renewal terms', record: 'HVAC maintenance plan', due: '2026-12-18' },
  ];
  const followUpGroups = [['overdue', 'Overdue'], ['today', 'Today'], ['week', 'Next 7 days']];

  const activity = [
    { type: 'stage', text: 'Moved from Proposal to Negotiation', record: 'Network refresh', when: '2 hours ago' },
    { type: 'call', text: 'Went through the revised quote with Priya Raman. Delivery to be split over two months.', record: 'Classroom laptops, 300 units', when: '4 hours ago' },
    { type: 'stage', text: 'Moved from Negotiation to Won', record: 'Forklift fleet service contract', when: 'Yesterday' },
    { type: 'email', text: 'Sent the maintenance plan and the price sheet.', record: 'Maria Chen', when: 'Yesterday' },
    { type: 'note', text: 'Budget approved for Q1. Decision after their board meeting on the 18th.', record: 'Smart thermostats, 40 rooms', when: 'Wednesday' },
    { type: 'stage', text: 'Moved from New to Qualified', record: 'Cold storage monitoring', when: 'Wednesday' },
    { type: 'call', text: 'Left a voicemail about the spring order.', record: 'Sofia Alvarez', when: 'Tuesday' },
    { type: 'email', text: 'Sent a case study from a similar clinic.', record: 'Imaging software licenses', when: 'Monday' },
  ];

  const kpi = {
    wonThisMonth: wonRevenue[11],
    wonThisMonthDeals: wonCount[11],
    wonLastMonth: wonRevenue[10],
    won12: sum(wonRevenue),
    wonDeals12: sum(wonCount),
    winRate: Math.round((sum(wonCount) / (sum(wonCount) + lostCount)) * 100),
    lost12: lostCount,
    overdue: followUps.filter((f) => f.group === 'overdue').length,
    upcoming: followUps.filter((f) => f.group !== 'overdue').length,
    followUps: followUps.length,
  };

  const fmt = {
    money: (n) => '$' + Math.round(n).toLocaleString('en-US'),
    compact: (n) => (n >= 1e6 ? '$' + +(n / 1e6).toFixed(1) + 'M' : n >= 1000 ? '$' + Math.round(n / 1000) + 'K' : '$' + n),
    short: (s) => parseDate(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    long: (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    weekday: (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    late: (n) => (n === 1 ? '1 day late' : n + ' days late'),
  };

  // Lucide icons (ISC license), 24px grid, drawn with the current text color.
  const PATHS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    organizations: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4M10 10h4M10 14h4M10 18h4"/>',
    contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    deals: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    pipeline: '<path d="M6 5v11"/><path d="M12 5v6"/><path d="M18 5v14"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8M16 17H8M10 9H8"/>',
    stage: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
  };
  const icon = (name, size = 16) =>
    `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;

  // Screens: #dashboard (the default) and #pipeline.
  const hooks = {};
  const on = (screen, fn) => { (hooks[screen] = hooks[screen] || []).push(fn); };
  function route() {
    const want = location.hash.slice(1);
    const screen = document.querySelector(`[data-screen="${want}"]`) ? want : 'dashboard';
    document.querySelectorAll('[data-screen]').forEach((el) => { el.hidden = el.dataset.screen !== screen; });
    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.dataset.nav === screen) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    (hooks[screen] || []).forEach((fn) => fn());
  }
  window.addEventListener('hashchange', route);
  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(route, 120); });
  document.addEventListener('DOMContentLoaded', () => { route(); if (document.fonts) document.fonts.ready.then(route); });

  // Charts: drawn as SVG at the container's width, with a hover readout.
  function niceScale(max, maxTicks) {
    const raw = max / maxTicks;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw);
    const top = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
    return { top, ticks };
  }

  function placeTip(el, tip, x, y, html) {
    tip.innerHTML = html;
    tip.hidden = false;
    const w = tip.offsetWidth;
    let left = x + 14;
    if (left + w > el.clientWidth) left = x - 14 - w;
    tip.style.left = left + 'px';
    tip.style.top = Math.max(0, y - tip.offsetHeight - 10) + 'px';
  }

  // o: values, labels, height, color, wash, grid, surface, cross, tickFmt, tip(i), notes [{i, text, pos}], partialLast, label
  function lineChart(el, o) {
    const W = el.clientWidth;
    if (!W) return;
    const H = o.height || 240;
    const m = { t: 24, r: 20, b: 30, l: 52 };
    const n = o.values.length;
    const sc = niceScale(Math.max(...o.values), 3);
    const pw = W - m.l - m.r;
    const ph = H - m.t - m.b;
    const x = (i) => m.l + (i * pw) / (n - 1);
    const y = (v) => m.t + ph - (v / sc.top) * ph;
    let g = '';
    sc.ticks.forEach((t) => {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="${o.grid}"/>`;
      g += `<text class="tick" x="${m.l - 10}" y="${y(t) + 4}" text-anchor="end">${o.tickFmt(t)}</text>`;
    });
    o.labels.forEach((l, i) => { g += `<text class="tick" x="${x(i)}" y="${H - 8}" text-anchor="middle">${l}</text>`; });
    const pts = o.values.map((v, i) => [x(i), y(v)]);
    const d = 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
    g += `<path d="${d}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z" fill="${o.wash}"/>`;
    g += `<path d="${d}" fill="none" stroke="${o.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    (o.notes || []).forEach((nt) => {
      const [px, py] = pts[nt.i];
      g += `<circle cx="${px}" cy="${py}" r="4.5" fill="${nt.hollow ? o.surface : o.color}" stroke="${nt.hollow ? o.color : o.surface}" stroke-width="2"/>`;
      const ty = nt.pos === 'below' ? py + 22 : py - 12;
      const anchor = nt.anchor || 'middle';
      g += `<text class="note" x="${px + (anchor === 'end' ? 4 : 0)}" y="${ty}" text-anchor="${anchor}">${nt.text}</text>`;
    });
    g += `<line class="xh" y1="${m.t}" y2="${m.t + ph}" stroke="${o.cross}" visibility="hidden"/>`;
    g += `<circle class="xd" r="4.5" fill="${o.color}" stroke="${o.surface}" stroke-width="2" visibility="hidden"/>`;
    g += `<rect class="hit" x="${m.l - 12}" y="0" width="${pw + 24}" height="${H}" fill="transparent"/>`;
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${o.label}">${g}</svg><div class="tip" hidden></div>`;
    const svg = el.querySelector('svg');
    const xh = svg.querySelector('.xh');
    const xd = svg.querySelector('.xd');
    const tip = el.querySelector('.tip');
    const hit = svg.querySelector('.hit');
    hit.addEventListener('pointermove', (e) => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      const i = Math.max(0, Math.min(n - 1, Math.round(((px - m.l) / pw) * (n - 1))));
      const [cx, cy] = pts[i];
      xh.setAttribute('x1', cx); xh.setAttribute('x2', cx); xh.setAttribute('visibility', 'visible');
      xd.setAttribute('cx', cx); xd.setAttribute('cy', cy); xd.setAttribute('visibility', 'visible');
      placeTip(el, tip, cx, cy, o.tip(i));
    });
    hit.addEventListener('pointerleave', () => { xh.setAttribute('visibility', 'hidden'); xd.setAttribute('visibility', 'hidden'); tip.hidden = true; });
  }

  // o: values, labels, height, color, grid, tickFmt, tip(i), labelIdx, axis (show the y ticks), label
  function barChart(el, o) {
    const W = el.clientWidth;
    if (!W) return;
    const H = o.height || 200;
    const m = { t: 24, r: 4, b: 30, l: o.axis ? 32 : 4 };
    const n = o.values.length;
    const sc = niceScale(Math.max(...o.values), 3);
    const pw = W - m.l - m.r;
    const ph = H - m.t - m.b;
    const band = pw / n;
    const bw = Math.min(24, band * 0.62);
    const y = (v) => m.t + ph - (v / sc.top) * ph;
    const base = y(0);
    let g = '';
    sc.ticks.forEach((t) => {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="${o.grid}"/>`;
      if (o.axis) g += `<text class="tick" x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${o.tickFmt(t)}</text>`;
    });
    o.values.forEach((v, i) => {
      const cx = m.l + band * i + band / 2;
      const x0 = cx - bw / 2;
      const top = y(v);
      const r = Math.min(4, base - top);
      g += `<path class="bar" data-i="${i}" d="M${x0},${base}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${base}Z" fill="${o.color}"/>`;
      const lab = band < 34 ? o.labels[i][0] : o.labels[i];
      g += `<text class="tick" x="${cx}" y="${H - 8}" text-anchor="middle">${lab}</text>`;
      if ((o.labelIdx || []).includes(i)) g += `<text class="note" x="${cx}" y="${top - 8}" text-anchor="middle">${v}</text>`;
      g += `<rect class="hitbar" data-i="${i}" x="${m.l + band * i}" y="0" width="${band}" height="${H}" fill="transparent"/>`;
    });
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${o.label}">${g}</svg><div class="tip" hidden></div>`;
    const svg = el.querySelector('svg');
    const tip = el.querySelector('.tip');
    svg.querySelectorAll('.hitbar').forEach((h) => {
      const i = +h.dataset.i;
      const bar = svg.querySelector(`.bar[data-i="${i}"]`);
      h.addEventListener('pointerenter', () => {
        bar.style.opacity = 0.75;
        placeTip(el, tip, m.l + band * i + band / 2, y(o.values[i]), o.tip(i));
      });
      h.addEventListener('pointerleave', () => { bar.style.opacity = 1; tip.hidden = true; });
    });
  }

  window.Mock = {
    TODAY, STAGES, board, totals, months, monthNames, wonRevenue, wonCount, funnel,
    followUps, followUpGroups, activity, kpi, fmt, icon, on, lineChart, barChart,
  };
})();
