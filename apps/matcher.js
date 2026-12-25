/* Consultant matcher: a small, local, deterministic text-matching demo.
   All people are invented. No network, no client code or data. */
(function () {
  'use strict';

  /* ---------- Demo data ---------- */

  // The demo has its own calendar so the same request always gives the same answer.
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // id: [label, aliases, {related skill: how much it counts}]
  // Alias prefixes: '=' exact word (no stemming), '^' exact word and capitals.
  const SKILLS = {
    java: ['Java', ['=java', '=jvm', '=jdk'], { kotlin: 0.6, csharp: 0.4 }],
    spring: ['Spring Boot', ['=spring boot', '^Spring', '=springboot'], { java: 0.4 }],
    kotlin: ['Kotlin', ['=kotlin'], { java: 0.6 }],
    csharp: ['C# / .NET', ['=c#', '=.net', '=dotnet', '=asp.net', '=csharp'], { java: 0.4 }],
    go: ['Go', ['=golang', '^Go'], { java: 0.3 }],
    python: ['Python', ['=python', '=pandas', '=django', '=fastapi'], {}],
    js: ['JavaScript', ['=javascript', '=js', '=ecmascript'], { ts: 0.9, react: 0.6, node: 0.7 }],
    ts: ['TypeScript', ['=typescript', '^TS'], { js: 0.7 }],
    react: ['React', ['=react', '=react.js', '=reactjs', '=next.js'], { vue: 0.5, js: 0.4 }],
    vue: ['Vue', ['=vue', '=vue.js', '=nuxt'], { react: 0.5, js: 0.4 }],
    node: ['Node.js', ['=node', '=node.js', '=nodejs'], { js: 0.5 }],
    frontend: ['Front-end development', ['=frontend', '=front end', 'web developer', 'web shop', 'webshop', 'website', 'web app', 'html', 'css'], { react: 0.8, vue: 0.8 }],
    backend: ['Back-end development', ['=backend', '=back end', 'server side', 'microservice'], { java: 0.8, csharp: 0.8, go: 0.8, node: 0.7, kotlin: 0.8 }],
    api: ['API design', ['=api', '=apis', 'rest api', '=graphql', 'integration'], { backend: 0.5 }],
    kafka: ['Kafka', ['=kafka', 'event streaming', 'event driven', '=rabbitmq', 'message queue'], { spark: 0.3 }],
    sql: ['SQL', ['=sql', '=postgres', '=postgresql', '=mysql', '=t sql', 'relational database', 'database'], { dataeng: 0.4 }],
    dataeng: ['Data engineering', ['data engineer', 'data engineering', 'data pipeline', 'pipeline', '=etl', '=elt', 'data warehouse', 'data platform', '=dbt'], { spark: 0.6, sql: 0.4 }],
    spark: ['Spark', ['=spark', '=pyspark', '=databricks', '=hadoop'], { dataeng: 0.4 }],
    ml: ['Machine learning', ['machine learning', '=ml', '=ai', 'artificial intelligence', 'data scientist', 'data science', 'deep learning', 'predictive model', 'forecasting', '=pytorch', '=tensorflow'], { python: 0.3, nlp: 0.7 }],
    nlp: ['Language technology (NLP)', ['=nlp', 'natural language', 'text mining', 'text analysis', 'language model', '=llm', '=llms', 'chatbot'], { ml: 0.5 }],
    bi: ['Reporting and BI', ['=power bi', '=powerbi', '=tableau', '=bi', 'dashboard', 'business intelligence', 'reporting', 'data visualisation', 'data visualization'], { sql: 0.3 }],
    aws: ['AWS', ['=aws', 'amazon web service'], { azure: 0.5, gcp: 0.5 }],
    azure: ['Azure', ['=azure'], { aws: 0.5, gcp: 0.5 }],
    gcp: ['Google Cloud', ['=gcp', 'google cloud'], { aws: 0.5, azure: 0.5 }],
    cloud: ['Cloud', ['cloud', 'cloud native', 'cloud migration'], { aws: 0.9, azure: 0.9, gcp: 0.9 }],
    k8s: ['Kubernetes', ['=kubernetes', '=k8s', '=openshift', '=helm'], { docker: 0.5 }],
    docker: ['Docker', ['=docker', 'container'], { k8s: 0.9 }],
    terraform: ['Terraform', ['=terraform', 'infrastructure as code', '=iac', '=pulumi'], { devops: 0.4 }],
    devops: ['DevOps', ['=devops', '=ci cd', '=sre', 'site reliability', 'platform engineer', 'platform engineering', 'deployment'], { terraform: 0.6, k8s: 0.6, docker: 0.4 }],
    pentest: ['Penetration testing', ['penetration test', 'penetration testing', 'penetration tester', 'pen test', 'pentest', 'pentesting', 'ethical hacking', 'red team'], { security: 0.5 }],
    security: ['Information security', ['security', 'cybersecurity', '=iso 27001', '=iso27001', '=nis2', 'risk assessment'], { pentest: 0.7, gdpr: 0.4 }],
    gdpr: ['GDPR and privacy', ['=gdpr', 'data protection', 'privacy'], { security: 0.4 }],
    qa: ['Test and QA', ['tester', 'testing', 'quality assurance', '=qa', 'test automation', 'automated test', '=selenium', '=cypress', '=playwright'], {}],
    a11y: ['Accessibility', ['accessibility', 'accessible', '=wcag', '=a11y', 'screen reader'], { ux: 0.4 }],
    ux: ['UX design', ['=ux', '=ui', 'user experience', 'user research', 'interaction design', 'designer', '=figma', 'usability', 'prototyping', 'wireframe'], { a11y: 0.4 }],
    pm: ['Project management', ['project manager', 'project management', 'project lead', 'programme manager', 'program manager', '=prince2', '=pmo'], { agile: 0.5 }],
    agile: ['Agile delivery', ['agile', 'scrum', 'scrum master', 'product owner', 'kanban', '=safe agile'], { pm: 0.5 }],
    ba: ['Business analysis', ['business analyst', 'business analysis', 'requirement gathering', 'process mapping', 'process improvement', 'process', '=bpmn'], { workshops: 0.4, pm: 0.4 }],
    workshops: ['Workshops and stakeholders', ['workshop', 'facilitate', 'facilitation', 'facilitator', 'stakeholder', 'stakeholder management'], { ba: 0.5, agile: 0.4 }],
    change: ['Change management', ['change management', 'organisational change', 'training', 'onboarding', 'user adoption'], { workshops: 0.4 }],
    mobile: ['Mobile apps', ['mobile app', 'mobile developer', 'mobile', '=ios', '=android', '=flutter', '=react native', '^Swift'], { react: 0.3, kotlin: 0.4 }],
    embedded: ['Embedded and IoT', ['embedded', '=iot', 'firmware', '=c++', 'microcontroller', 'sensor'], {}],
    sap: ['SAP', ['=sap', '=s 4hana'], {}],
    cobol: ['COBOL', ['=cobol', 'mainframe'], {}],
    php: ['PHP', ['=php', '=laravel', '=wordpress'], {}],
    ruby: ['Ruby', ['=ruby', '=rails'], {}],
    rust: ['Rust', ['^Rust'], {}]
  };
  const DOMAINS = {
    finance: ['Banking and payments', ['bank', 'banking', 'payment', 'financial', 'finance', 'fintech']],
    insurance: ['Insurance', ['insurance', 'insurer', 'pension']],
    health: ['Healthcare', ['health', 'healthcare', 'hospital', 'medical', 'clinic', 'patient', 'pharma']],
    public: ['Public sector', ['public sector', 'government', 'municipality', 'ministry', 'public agency']],
    energy: ['Energy', ['energy', 'wind', 'wind farm', 'utility', 'power grid', 'solar']],
    retail: ['Retail and e-commerce', ['retail', 'retailer', 'e commerce', 'ecommerce', 'web shop', 'webshop', 'online shop', 'store']],
    logistics: ['Logistics', ['logistics', 'shipping', 'transport', 'warehouse', 'freight', 'supply chain']]
  };
  const LANGS = {
    da: ['Danish', ['=danish', '=dansk']], en: ['English', ['=english']], de: ['German', ['=german', '=deutsch']],
    sv: ['Swedish', ['=swedish']], no: ['Norwegian', ['=norwegian']], fr: ['French', ['=french']], es: ['Spanish', ['=spanish']],
    nl: ['Dutch', ['=dutch']], pl: ['Polish', ['^Polish']], lv: ['Latvian', ['=latvian']]
  };
  const PLACES = {
    copenhagen: ['Copenhagen', 'dk', ['=copenhagen', '=københavn', '=cph']], aarhus: ['Aarhus', 'dk', ['=aarhus', '=århus']], odense: ['Odense', 'dk', ['=odense']],
    malmo: ['Malmö', 'se', ['=malmö', '=malmo']], stockholm: ['Stockholm', 'se', ['=stockholm']], oslo: ['Oslo', 'no', ['=oslo']],
    hamburg: ['Hamburg', 'de', ['=hamburg']], berlin: ['Berlin', 'de', ['=berlin']], riga: ['Riga', 'lv', ['=riga']], amsterdam: ['Amsterdam', 'nl', ['=amsterdam']],
    dk: ['Denmark', 'dk', ['=denmark']], se: ['Sweden', 'se', ['=sweden']], no: ['Norway', 'no', ['=norway']], de: ['Germany', 'de', ['=germany']], lv: ['Latvia', 'lv', ['=latvia']], nl: ['Netherlands', 'nl', ['=netherlands']],
    nordics: ['Nordics', '*', ['nordic', '=scandinavia']]
  };
  const NORDIC = ['dk', 'se', 'no'];
  const WORK = { remote: ['Remote', ['remote', 'remotely', 'from home', 'distributed team']], onsite: ['On site', ['on site', 'onsite', 'in the office', 'in office', 'in person']] };
  const LEVELS = {
    1: ['Junior', ['junior', 'graduate', 'entry level']], 2: ['Mid-level', ['mid level', 'medior', 'intermediate']],
    3: ['Senior', ['senior', 'experienced', 'seasoned', '=expert']], 4: ['Lead', ['lead', 'principal', 'architect', 'head of']]
  };
  const LEVEL_NAME = ['', 'junior', 'mid-level', 'senior', 'lead'];

  // Skill numbers: 1 = some, 2 = solid, 3 = main strength. free = month index, days = days a week.
  const PEOPLE = [
    { id: 'ada', name: 'Ada Bytewell', role: 'Senior back-end developer', level: 3, years: 9, city: 'copenhagen', remote: true, free: 1, days: 5, langs: ['da', 'en'], skills: { java: 3, spring: 3, kafka: 2, sql: 2, backend: 3, api: 2, docker: 1 }, domains: ['finance', 'insurance'], bio: 'Builds payment and account services that must not lose a transaction. Likes small services and clear contracts.' },
    { id: 'nils', name: 'Nils Querysen', role: 'Data engineer', level: 3, years: 8, city: 'aarhus', remote: true, free: 0, days: 5, langs: ['da', 'en'], skills: { python: 3, sql: 3, dataeng: 3, spark: 2, azure: 2 }, domains: ['energy', 'retail'], bio: 'Moves data from old systems into tidy warehouses. Sets up monitoring so broken pipelines are noticed early.' },
    { id: 'freja', name: 'Freja Cloudberg', role: 'Cloud and platform lead', level: 4, years: 14, city: 'copenhagen', remote: true, free: 3, days: 5, langs: ['da', 'en', 'sv'], skills: { cloud: 3, azure: 3, aws: 2, k8s: 3, docker: 3, terraform: 3, devops: 3, security: 1 }, domains: ['public', 'finance'], bio: 'Leads cloud migrations and platform teams. Writes runbooks that people read.' },
    { id: 'otto', name: 'Otto Pixelmann', role: 'Front-end developer', level: 3, years: 7, city: 'hamburg', remote: true, free: 1, days: 3, langs: ['de', 'en'], skills: { react: 3, ts: 3, js: 3, frontend: 3, a11y: 2, node: 1 }, domains: ['retail'], bio: 'Builds checkout flows and component libraries. Tests every page with a keyboard first.' },
    { id: 'signe', name: 'Signe Wireframe', role: 'UX designer', level: 3, years: 8, city: 'copenhagen', remote: true, free: 0, days: 3, langs: ['da', 'en'], skills: { ux: 3, a11y: 3, workshops: 2, frontend: 1 }, domains: ['health', 'public'], bio: 'Interviews users, sketches early and tests prototypes with people who will use them.' },
    { id: 'viktor', name: 'Viktor Lockhart', role: 'Security consultant', level: 4, years: 13, city: 'hamburg', remote: false, free: 2, days: 5, langs: ['de', 'en'], skills: { security: 3, pentest: 3, gdpr: 2, cloud: 1 }, domains: ['health', 'finance'], bio: 'Runs audits and penetration tests, then helps teams fix what was found in order of risk.' },
    { id: 'maja', name: 'Maja Standup', role: 'Project manager', level: 3, years: 11, city: 'aarhus', remote: true, free: 2, days: 5, langs: ['da', 'en', 'no'], skills: { pm: 3, agile: 3, workshops: 2, change: 2, ba: 1 }, domains: ['public', 'health'], bio: 'Keeps scope, budget and people on the same page. Comfortable with suppliers and steering groups.' },
    { id: 'emil', name: 'Emil Tensorsen', role: 'Machine learning engineer', level: 2, years: 5, city: 'copenhagen', remote: true, free: 1, days: 5, langs: ['da', 'en'], skills: { python: 3, ml: 3, nlp: 3, sql: 1, docker: 1, aws: 1 }, domains: ['insurance', 'health'], bio: 'Trains and ships text classification and forecasting models. Explains results in plain words.' },
    { id: 'linnea', name: 'Linnea Flowchart', role: 'Business analyst', level: 3, years: 10, city: 'malmo', remote: true, free: 0, days: 5, langs: ['sv', 'da', 'en'], skills: { ba: 3, workshops: 3, change: 2, bi: 1, sql: 1 }, domains: ['logistics', 'public'], bio: 'Turns messy processes into clear plans. Runs workshops and writes requirements that developers can use.' },
    { id: 'jonas', name: 'Jonas Sharpe', role: '.NET developer', level: 3, years: 12, city: 'odense', remote: true, free: 4, days: 5, langs: ['da', 'en'], skills: { csharp: 3, sql: 2, azure: 2, backend: 3, api: 2, java: 1 }, domains: ['logistics', 'energy'], bio: 'Maintains and renews long-lived business systems. Good at taking over code without documentation.' },
    { id: 'ines', name: 'Ines Assertova', role: 'Test automation engineer', level: 2, years: 6, city: 'riga', remote: true, free: 0, days: 5, langs: ['lv', 'en', 'de'], skills: { qa: 3, js: 2, java: 1, devops: 1, api: 1 }, domains: ['finance', 'retail'], bio: 'Builds automated test suites and finds the edge cases nobody wrote down.' },
    { id: 'theo', name: 'Theo Stackman', role: 'Full-stack developer', level: 2, years: 4, city: 'berlin', remote: true, free: 0, days: 5, langs: ['de', 'en', 'fr'], skills: { ts: 2, react: 2, node: 3, js: 3, frontend: 2, backend: 2, api: 2, mobile: 2, aws: 1, sql: 1 }, domains: ['logistics', 'retail'], bio: 'Takes a feature from database to button. Has shipped web and mobile apps with small teams.' },
    { id: 'karla', name: 'Karla Kotlinova', role: 'Back-end developer', level: 2, years: 5, city: 'oslo', remote: true, free: 2, days: 5, langs: ['no', 'en', 'pl'], skills: { kotlin: 3, java: 2, spring: 2, go: 2, aws: 2, backend: 3, kafka: 1, mobile: 1 }, domains: ['energy', 'finance'], bio: 'Splits large systems into services and keeps response times low.' },
    { id: 'bo', name: 'Bo Chartsen', role: 'BI analyst', level: 1, years: 2, city: 'copenhagen', remote: false, free: 0, days: 5, langs: ['da', 'en'], skills: { bi: 3, sql: 2, python: 1, dataeng: 1 }, domains: ['retail', 'finance'], bio: 'Builds dashboards that answer one question at a time. Recently graduated and quick to learn.' }
  ];

  const SAMPLES = [
    ['Payments back end', 'We need a senior Java developer with Spring Boot and Kafka for a payments platform at a bank. Danish is required, ideally based in Copenhagen. Start in March.'],
    ['Data pipelines', 'Looking for a data engineer to build pipelines in Python and SQL on Azure. Spark is a plus. Remote is fine, English speaking, available as soon as possible.'],
    ['Web shop, no Java', 'Our web shop needs a React and TypeScript developer who cares about accessibility. At least 5 years of experience, part time, starting in February. No Java.'],
    ['Security audit', 'Security specialist for an audit of hospital systems: ISO 27001, GDPR and penetration testing. German speaking, on site in Hamburg, starting in two months.'],
    ['Messy process', 'Someone who can run workshops, talk to stakeholders and turn a messy process into a clear plan.']
  ];

  /* ---------- Text processing ---------- */

  const STOP = new Set(('a an and are as at be by can could do does for from has have help i in into is it its like looking me must my need needs of on one or our ours out ' +
    'please should so some someone somebody that the their them then there these they this to us want wants we who will with within would you your year years month months week weeks day days ' +
    'experience experienced work working team project client company strong good great required requirement able also about any long but not no person people consultant start starting available soon new use using plus ideally').split(' '));

  function stem(w) {
    w = w.toLowerCase();
    if (w.length <= 4 || /[^a-zà-ÿ]/.test(w)) return w;
    w = w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
    if (w.length > 6) w = w.replace(/(ing|ion|ed)$/, '');
    w = w.replace(/([b-df-hj-kmnprt])\1$/, '$1');
    return w.length > 4 ? w.replace(/e$/, '') : w;
  }

  const TOKEN = /\.net\b|[\p{L}\p{N}]+(?:\.(?:js|net))?(?:['’]\p{L}+)?[+#]*|[,.;:!?()\n]|\s[-–]\s/giu;
  function tokenize(text) {
    const out = [];
    for (const m of text.matchAll(TOKEN)) {
      const raw = m[0], punct = !/[\p{L}\p{N}]/u.test(raw);
      out.push({ raw, low: raw.toLowerCase().replace(/’/g, "'"), stem: punct ? raw : stem(raw), s: m.index, e: m.index + raw.length, punct });
    }
    return out;
  }

  // Phrase index: first key -> entries, longest phrase first.
  const INDEX = [];
  function addAliases(type, id, label, aliases) {
    aliases.forEach(a => {
      const mode = a[0] === '=' || a[0] === '^' ? a[0] : '';
      const words = (mode ? a.slice(1) : a).split(' ');
      INDEX.push({ type, id, label, mode, keys: words.map(w => mode ? w : stem(w)) });
    });
  }
  Object.keys(SKILLS).forEach(id => addAliases('skill', id, SKILLS[id][0], SKILLS[id][1]));
  Object.keys(DOMAINS).forEach(id => addAliases('domain', id, DOMAINS[id][0], DOMAINS[id][1]));
  Object.keys(LANGS).forEach(id => addAliases('lang', id, LANGS[id][0], LANGS[id][1]));
  Object.keys(PLACES).forEach(id => addAliases('place', id, PLACES[id][0], PLACES[id][2]));
  Object.keys(WORK).forEach(id => addAliases('work', id, WORK[id][0], WORK[id][1]));
  Object.keys(LEVELS).forEach(id => addAliases('level', id, LEVELS[id][0], LEVELS[id][1]));
  INDEX.sort((a, b) => b.keys.length - a.keys.length);

  // Long, distinctive names where a one-letter typo is safe to correct.
  const TYPO = ['python', 'kotlin', 'javascript', 'typescript', 'kubernetes', 'terraform', 'postgresql', 'accessibility', 'security', 'copenhagen', 'stockholm', 'hamburg', 'danish', 'english', 'german'];
  function oneEdit(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    let x = a.length - 1, y = b.length - 1;
    while (x >= i && y >= i && a[x] === b[y]) { x--; y--; }
    if (x - i <= 0 && y - i <= 0) return true;
    return x - i === 1 && y - i === 1 && a[i] === b[i + 1] && a[i + 1] === b[i]; // swapped letters
  }
  function typoOf(low) {
    return low.length < 5 ? null : TYPO.find(t => t[0] === low[0] && oneEdit(low, t)) || null;
  }

  // Words that look like a skill or language but mean something else here.
  function falseFriend(entry, toks, i) {
    const prev = toks[i - 1], next = toks[i + entry.keys.length];
    const p = prev ? prev.low : '', n = next ? next.low : '';
    if (entry.id === 'go' && entry.mode === '^') return !prev || prev.punct && !/[,(]/.test(prev.raw) || /^(live|to|through|ahead|for|with|beyond)$/.test(n);
    if (entry.id === 'spring' && entry.mode === '^' && entry.keys.length === 1) return /^(in|this|next|from|by|before|after|during|the|early|late)$/.test(p);
    if (entry.id === 'react' && entry.keys.length === 1) return /^(to|quickly|fast)$/.test(n) || p === 'to';
    if (entry.type === 'lang') return /^(client|company|bank|market|office|public|law|firm|customer|hospital|energy|insurance|retailer|municipality)s?$/.test(n);
    if (entry.id === 'finance' && entry.keys[0] === 'bank') return n === 'holiday';
    if (entry.id === 'ba' && entry.keys.length === 1) return /^(hiring|recruitment)$/.test(p);
    if (entry.id === 'logistics' && entry.keys[0] === stem('warehouse')) return p === 'data';
    if (entry.id === 'change' && entry.keys[0] === stem('training')) return /^(model|models|our|a)$/.test(p) && n === 'set';
    return false;
  }

  const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, few: 3, couple: 2 };
  const num = s => { s = s.toLowerCase(); return s in NUM ? NUM[s] : parseInt(s, 10); };
  const N = '\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve';

  // Years, start dates and capacity are easier to read with patterns than with a dictionary.
  function patterns(text) {
    const found = [], add = (m, type, value, label, kind) => found.push({ type, value, label, s: m.index, e: m.index + m[0].length, kind: kind || 'must' });
    const before = i => text.slice(Math.max(0, i - 34), i);
    for (const m of text.matchAll(new RegExp('(?:(?:at least|minimum(?: of)?|min\\.?|over|more than)\\s+)?\\b(' + N + ')\\s*\\+?\\s*(?:(?:-|–|to)\\s*\\d{1,2}\\s*)?\\+?(?:-|\\s)?(?:years?|yrs?)\\b(?:[\'’])?(?: (?:of )?experience)?', 'gi'))) {
      if (/^[\s-]*(contract|programme|program|project|plan|roadmap|old|ago|deal|period|warranty)/i.test(text.slice(m.index + m[0].length)) || /\b(for|in|within|last|past|next|over the)\s+(a\s+)?$/i.test(before(m.index))) continue;
      const y = num(m[1]); if (y > 0 && y <= 40) add(m, 'years', y, y + '+ years');
    }
    const ending = /\b(until|till|through|(?<!back[\s-]?)(?<!front[\s-]?)end|ends|ending|deadline|finish\w*|deliver\w*|live|done|complete\w*|last\w*)\b[^.,;!?\n]*$/i;
    const start = (m, v, soon) => { if (!ending.test(before(m.index))) add(m, 'start', v, soon ? 'Start now' : 'Start by ' + MONTHS[v]); };
    for (const m of text.matchAll(/\b(asap|(?:as )?soon as possible|immediately|immediate start|right away|straight away|urgent(?:ly)?|start(?:ing)? now|available now)\b/gi)) start(m, 0, true);
    for (const m of text.matchAll(/\b(?:start(?:ing|s)?\s+)?next month\b/gi)) start(m, 1);
    for (const m of text.matchAll(new RegExp('\\b(?:start(?:ing|s)?\\s+)?(?:in|within)\\s+(?:a\\s+)?(' + N + '|a|few|couple)(?:\\s+of)?\\s+(weeks?|months?)\\b', 'gi'))) {
      const n = num(m[1]), v = /week/i.test(m[2]) ? Math.round(n / 4.3) : n;
      if (v <= 11) start(m, v, v === 0);
    }
    for (const m of text.matchAll(/\b(?:(?:start(?:ing|s)?\s+)?(?:in|from|by)\s+)?(?:early\s+)?Q([1-4])\b/gi)) start(m, (m[1] - 1) * 3);
    for (const m of text.matchAll(/\b(?:start(?:ing|s)?\s+)?(in|this|next|from|after|by|during)\s+(?:the\s+)?(spring|summer|autumn|fall|winter)\b(?!\s+boot)/gi)) {
      if (/^(by|from|in)$/i.test(m[1]) && /\bSpring$/.test(m[0]) && !/the\s+Spring$/.test(m[0])) continue; // "in Spring" is the framework
      const base = { spring: 2, summer: 5, autumn: 8, fall: 8, winter: 11 }[m[2].toLowerCase()];
      start(m, Math.min(11, base + (/after/i.test(m[1]) ? 2 : 0)));
    }
    for (const m of text.matchAll(/\b((?:start(?:ing|s)?\s+)?(?:(?:in|from|by|before|on|around|since|to|start|starting|available)\s+)?(?:(?:early|mid|late|the)[\s-]+)?(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?)?)(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b/gi)) {
      const lead = m[1].trim(), word = m[2];
      if (/\bto$/i.test(lead) || /since/i.test(lead)) continue;
      if (/^(may|march|mar|jan)$/i.test(word) && !lead) continue; // the verb, or a name
      let v = MONTHS.findIndex(x => x.toLowerCase().startsWith(word.toLowerCase().slice(0, 3)));
      if (/before/i.test(lead)) v = Math.max(0, v - 1);
      start(m, v);
    }
    for (const m of text.matchAll(/\bfull[\s-]?time\b/gi)) add(m, 'days', 5, 'Full time');
    for (const m of text.matchAll(/\bpart[\s-]?time\b/gi)) add(m, 'days', 3, 'Part time');
    for (const m of text.matchAll(new RegExp('\\b(' + N + ')(?:\\s*(?:-|to)\\s*(\\d))?\\s+days?\\s+(?:a|per)\\s+week\\b', 'gi'))) { const d = num(m[1]); if (d >= 1 && d <= 5) add(m, 'days', d, d + (d === 1 ? ' day' : ' days') + ' a week'); }
    found.sort((a, b) => a.s - b.s || b.e - a.e);
    let end = -1;
    return found.filter(f => f.s >= end && (end = f.e, true));
  }

  // Stretches of text that mark a wish rather than a demand.
  function niceSpans(text) {
    const spans = [];
    for (const m of text.matchAll(/\b(nice to have|nice-to-have|ideally|preferably|preferred|prefer|bonus|optional(?:ly)?|(?:a |an )?(?:big |real |huge )?(?:plus|advantage)|is welcome|are welcome)\b(\s*:)?/gi)) {
      const from = m.index, to = from + m[0].length, after = text.slice(to);
      const forward = m[2] || /^(ideally|preferably|prefer)$/i.test(m[1]) || /^\s+[\p{L}\p{N}]/u.test(after) && !/^\s+(but|and|if|though|for)\b/i.test(after);
      if (forward) {
        const stop = after.search(m[2] ? /[.!?;](\s|$)|\n/ : /[.!?;,](\s|$)|\n|\b(but|must|required)\b/);
        spans.push([to, stop < 0 ? text.length : to + stop]);
      } else {
        const head = text.slice(0, from);
        let cut = 0;
        for (const b of head.matchAll(/[.!?;,:](?=\s)|\n|\b(but|must|required|needed)\b/g)) cut = b.index + b[0].length;
        spans.push([cut, from]);
      }
    }
    return spans;
  }

  const CUE = /^(no|not|without|avoid|avoiding|except|excluding|exclude|never|nor|don't|doesn't|isn't|won't)$/;

  /** Read a request. Returns hits (with positions) and a merged list of requirements. */
  function extract(text) {
    const toks = tokenize(text), pats = patterns(text), hits = [];
    const taken = t => pats.some(p => t.s < p.e && t.e > p.s);
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t.punct || taken(t)) continue;
      const matches = [];
      let len = 0;
      for (const en of INDEX) {
        if (en.keys.length < len) break;
        const ok = en.keys.every((k, j) => {
          const u = toks[i + j];
          return u && !u.punct && !taken(u) && (en.mode === '^' ? u.raw === k : en.mode === '=' ? u.low === k : u.stem === k);
        });
        if (ok && !falseFriend(en, toks, i)) { matches.push(en); len = en.keys.length; }
      }
      if (!matches.length) {
        const fix = typoOf(t.low), en = fix && INDEX.find(x => x.keys.length === 1 && (x.keys[0] === fix || x.keys[0] === stem(fix)));
        if (en) { matches.push(en); len = 1; t.fix = fix; }
      }
      const seen = new Set();
      matches.forEach(en => {
        const key = en.type + en.id; if (seen.has(key)) return; seen.add(key);
        hits.push({ type: en.type, id: en.id, label: en.label, i, j: i + len - 1, s: t.s, e: toks[i + len - 1].e, kind: 'must', typo: !!t.fix });
      });
      if (len) i += len - 1;
    }

    // Lists such as "Java, PHP or C#": which hits belong together?
    const spots = []; hits.forEach(h => { const l = spots[spots.length - 1]; if (l && l.i === h.i) l.hits.push(h); else spots.push({ i: h.i, j: h.j, hits: [h] }); });
    const joiner = (a, b) => {
      const mid = toks.slice(a.j + 1, b.i).map(t => t.low.trim());
      // An unknown word inside the list (", Perl or") does not break it.
      if (!/^(?:(?:,|and|or|nor) )*$/.test((mid.join(' ') + ' ').replace(/((?:,|and|or|nor) )[^\s,]+ (?=(?:,|and|or|nor) )/g, '$1'))) return null;
      return mid.includes('or') || mid.includes('nor') ? 'or' : mid.includes(',') ? ',' : 'and';
    };
    const words = (from, step, max) => { const out = []; for (let k = from; toks[k] && !toks[k].punct && out.length < max; k += step) out.push(toks[k].low); return out; };
    const notNeeded = /\b(?:not|isn't|aren't)\b(?: \w+)? (?:need|requir|necess|a must|essential|importan)/;
    spots.forEach((sp, n) => {
      const back = words(sp.i - 1, -1, 5), at = back.findIndex(w => CUE.test(w));
      const after = words(sp.j + 1, 1, 5).join(' ');
      let kind = null;
      if (at >= 0) {
        const mid = back.slice(0, at).reverse();
        const prevSpotBetween = n > 0 && spots[n - 1].j > sp.i - 1 - at;
        const opposite = mid.some(w => /^(but|just|only|merely|have|has|got|know|knows|one|house|hesitate|limited|sure|later|forget)$/.test(w));
        if (!prevSpotBetween && !opposite) kind = mid.some(w => /^(need|require|necessarily|matter)/.test(w)) || /^(?:\w+ )?(?:is )?(?:needed|required|necessary)/.test(after) && back[at] === 'no' ? 'off' : 'exclude';
      }
      if (!kind && /\b(instead of|rather than|other than)$/.test(words(sp.i - 1, -1, 2).reverse().join(' '))) kind = 'off';
      if (kind && !sp.done) {
        sp.hits.forEach(h => { h.kind = kind; });
        // Carry the "no" along a list, but past a comma only when the list ends in "or".
        let k = n, comma = false; const pending = [];
        while (spots[k + 1]) {
          const jn = joiner(spots[k], spots[k + 1]); if (!jn) break;
          if (jn === ',') comma = true;
          k++; pending.push(spots[k]);
          if (jn === 'or') { pending.splice(0).forEach(x => x.hits.forEach(h => { h.kind = kind; })); }
          else if (jn === 'and' && !comma) pending.splice(0).forEach(x => x.hits.forEach(h => { h.kind = kind; }));
        }
      }
      if (notNeeded.test(' ' + after) && /^(?:\w+ )?(?:is |are |skills? |knowledge |experience )*(?:not|isn't|aren't)/.test(after)) {
        sp.hits.forEach(h => { h.kind = 'off'; });
        for (let k = n; k > 0; k--) { const jn = joiner(spots[k - 1], spots[k]); if (jn === 'and' || jn === 'or') spots[k - 1].hits.forEach(h => { h.kind = 'off'; }); else break; }
      }
    });
    // Only skills, places and levels can sensibly be ruled out; for the rest "no" means "not asked for".
    hits.forEach(h => { if (h.kind === 'exclude' && !/^(skill|place|level)$/.test(h.type)) h.kind = 'off'; });
    const nice = niceSpans(text), all = hits.concat(pats).sort((a, b) => a.s - b.s);
    all.forEach(h => { if (h.kind === 'must' && nice.some(([a, b]) => h.s >= a && h.e <= b)) h.kind = 'nice'; });

    // Merge repeats. A firm requirement beats a wish; an explicit "no" beats both.
    const rank = { off: 0, nice: 1, must: 2, exclude: 3 }, merged = new Map();
    all.forEach(h => { const k = h.type + ':' + (h.id || (h.type === 'years' ? h.value : '')), o = merged.get(k); if (!o || rank[h.kind] > rank[o.kind]) merged.set(k, h); });
    const reqs = [...merged.values()], of = (type, ...kinds) => reqs.filter(r => r.type === type && kinds.includes(r.kind));
    const wanted = type => of(type, 'must', 'nice');

    // Words for the text similarity, minus anything ruled out.
    const terms = [];
    toks.forEach((t, i) => {
      if (t.punct || STOP.has(t.low) || /^\d+$/.test(t.low) || taken(t)) return;
      if (hits.some(h => i >= h.i && i <= h.j && (h.kind === 'exclude' || h.kind === 'off'))) return;
      terms.push(t.stem);
    });
    wanted('skill').forEach(r => terms.push('skill:' + r.id));
    wanted('domain').forEach(r => terms.push('domain:' + r.id));

    const levels = wanted('level').map(r => +r.id), noLevels = of('level', 'exclude').map(r => +r.id);
    const yrs = wanted('years').map(r => r.value), start = wanted('start')[0], days = wanted('days')[0];
    return {
      text, hits: all, reqs, terms,
      skills: wanted('skill'), noSkills: of('skill', 'exclude'), domains: wanted('domain'), langs: wanted('lang'),
      places: wanted('place'), noPlaces: of('place', 'exclude'), work: wanted('work').map(r => r.id),
      level: levels.length ? Math.max(...levels) : 0, noLevels, years: yrs.length ? Math.max(...yrs) : 0,
      start: start ? start.value : null, days: days ? days.value : null
    };
  }

  /* ---------- TF-IDF ---------- */

  const DOCS = PEOPLE.map(p => {
    const t = tokenize(p.role + '. ' + p.bio).filter(x => !x.punct && !STOP.has(x.low)).map(x => x.stem);
    Object.keys(p.skills).forEach(s => { for (let k = 0; k < p.skills[s]; k++) t.push('skill:' + s); });
    p.domains.forEach(d => t.push('domain:' + d));
    return t;
  });
  const DF = {};
  DOCS.forEach(d => new Set(d).forEach(t => { DF[t] = (DF[t] || 0) + 1; }));
  const idf = t => Math.log((PEOPLE.length + 1) / ((DF[t] || 0) + 1)) + 1;
  function vector(terms) {
    const v = {}; let sum = 0;
    terms.forEach(t => { v[t] = (v[t] || 0) + 1; });
    Object.keys(v).forEach(t => { v[t] = (1 + Math.log(v[t])) * idf(t); sum += v[t] * v[t]; });
    return { v, len: Math.sqrt(sum) || 1 };
  }
  const VECS = DOCS.map(vector);
  function cosine(a, b) {
    let s = 0; Object.keys(a.v).forEach(t => { if (b.v[t]) s += a.v[t] * b.v[t]; });
    return s / (a.len * b.len);
  }

  /* ---------- Scoring ---------- */

  const skillName = id => SKILLS[id][0], pct = x => Math.round(x * 100), clamp = x => Math.max(0, Math.min(1, x));
  const list = (a, w) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ' + (w || 'and') + ' ' + a[a.length - 1];
  const freeText = p => p.free === 0 ? 'free now' : 'free from ' + MONTHS[p.free];

  function coverSkill(p, id) {
    const own = p.skills[id];
    let best = own ? { score: [0, 0.6, 0.85, 1][own], own } : { score: 0 };
    const rel = SKILLS[id][2];
    Object.keys(rel).forEach(r => { const s = p.skills[r] ? rel[r] * [0, 0.6, 0.85, 1][p.skills[r]] : 0; if (s > best.score) best = { score: s, via: r, own }; });
    return best;
  }

  function assess(p, i, req, qvec) {
    const why = { matched: [], partial: [], missing: [], experience: [], availability: [], fit: [], cuts: [] };
    const sim = clamp(cosine(qvec, VECS[i]) * 2);

    // Skills: coverage of what was asked, plus similarity of the whole text.
    let skills = sim, cover = null;
    if (req.skills.length) {
      let got = 0, total = 0;
      req.skills.forEach(r => {
        const w = r.kind === 'nice' ? 0.35 : 1, c = coverSkill(p, r.id), tag = r.kind === 'nice' ? ' (nice to have)' : '';
        got += w * c.score; total += w;
        if (c.own >= 2) why.matched.push(r.label + (c.own === 3 ? ', a main strength' : '') + tag);
        else if (c.via) why.partial.push(r.label + ': has ' + skillName(c.via) + ', which is related' + tag);
        else if (c.own) why.partial.push(r.label + ': some experience' + tag);
        else why.missing.push(r.label + tag);
      });
      cover = got / total;
      skills = 0.8 * cover + 0.2 * sim;
    }

    // Experience: level, years and industry.
    const parts = [];
    if (req.level) {
      const d = p.level - req.level;
      parts.push(d === 0 ? 1 : d > 0 ? (d === 1 ? 0.9 : 0.7) : d === -1 ? 0.5 : 0.15);
      why.experience.push('Asked for ' + LEVEL_NAME[req.level] + ', is ' + LEVEL_NAME[p.level]);
    }
    if (req.years) { parts.push(clamp(p.years / req.years)); why.experience.push(p.years + ' years, asked for ' + req.years + ' or more'); }
    if (!parts.length) { parts.push(clamp(0.6 + p.years / 30)); why.experience.push(p.years + ' years (no level asked for, so this counts lightly)'); }
    let experience = parts.reduce((a, b) => a + b, 0) / parts.length;
    if (req.domains.length) {
      const hit = req.domains.filter(d => p.domains.includes(d.id));
      experience = 0.7 * experience + 0.3 * hit.length / req.domains.length;
      if (hit.length) why.experience.push('Has worked with ' + list(hit.map(d => d.label.toLowerCase())));
      const no = req.domains.filter(d => !hit.includes(d));
      if (no.length) why.experience.push('No background in ' + list(no.map(d => d.label.toLowerCase()), 'or'));
    }

    // Availability: start month and days a week.
    let availability;
    if (req.start === null) { availability = clamp(1 - p.free * 0.08); why.availability.push('Is ' + freeText(p) + ' (no start date asked for)'); }
    else {
      const late = p.free - req.start;
      availability = late <= 0 ? 1 : late === 1 ? 0.6 : late === 2 ? 0.3 : 0;
      why.availability.push('Is ' + freeText(p) + (late <= 0 ? ', in time' : ', ' + late + (late === 1 ? ' month' : ' months') + ' late'));
    }
    if (req.days) {
      const ok = p.days >= req.days;
      if (!ok) availability *= 0.7;
      why.availability.push('Works up to ' + p.days + ' days a week' + (ok ? '' : ', asked for ' + req.days));
    }

    // Language, place and exclusions cut the total instead of adding to it.
    let factor = 1;
    const cut = (f, text) => { factor *= f; why.cuts.push(text + ' (score cut by ' + pct(1 - f) + '%)'); };
    req.langs.forEach(l => {
      if (p.langs.includes(l.id)) why.fit.push('Speaks ' + l.label);
      else cut(l.kind === 'nice' ? 0.93 : 0.7, 'Does not list ' + l.label);
    });
    const city = PLACES[p.city], onsite = req.work.includes('onsite'), remoteOk = req.work.includes('remote');
    const inPlace = r => r.id === p.city || r.id === city[1] || r.id === 'nordics' && NORDIC.includes(city[1]);
    if (req.places.length) {
      const names = list(req.places.map(r => r.label), 'or'), soft = req.places.every(r => r.kind === 'nice');
      if (req.places.some(inPlace)) why.fit.push('Based in ' + city[0]);
      else if (remoteOk && p.remote) why.fit.push('Based in ' + city[0] + ', works remotely');
      else if (onsite) cut(soft ? 0.85 : 0.6, 'Based in ' + city[0] + ', on site in ' + names + ' asked for');
      else if (req.places.some(r => PLACES[r.id][1] === city[1])) cut(soft ? 0.97 : 0.92, 'Based in ' + city[0] + ', same country as ' + names);
      else cut(soft ? 0.95 : p.remote ? 0.85 : 0.7, 'Based in ' + city[0] + ', not ' + names + (p.remote ? ', but can work remotely' : ''));
    } else if (remoteOk) {
      if (p.remote) why.fit.push('Can work remotely'); else cut(0.8, 'Does not work remotely');
    }
    if (req.noPlaces.some(inPlace)) cut(0.6, 'Based in ' + city[0] + ', which you ruled out');
    if (req.noLevels.includes(p.level)) cut(0.5, 'Is ' + LEVEL_NAME[p.level] + ', which you ruled out');
    req.noSkills.forEach(r => {
      const lv = p.skills[r.id];
      if (lv) cut(lv >= 2 ? 0.35 : 0.75, (lv >= 2 ? 'Works a lot with ' : 'Has some ') + r.label + ', which you ruled out');
    });
    if (cover !== null && cover < WEAK) cut(0.5, 'Covers almost none of the skills asked for');
    return { p, dims: { skills, experience, availability }, cover, sim, factor, why };
  }

  const WEAK = 0.15; // below this share of the asked skills, a person is only there to fill the list
  const DEFAULTS = { skills: 60, experience: 20, availability: 20 };

  /** Combine the parts with the chosen weights. Cheap enough to run on every slider move. */
  function rank(result, weights) {
    const w = Object.assign({}, DEFAULTS, weights);
    if (!result.useSkills) w.skills = 0;
    let sum = w.skills + w.experience + w.availability;
    if (!sum) { w.skills = result.useSkills ? 1 : 0; w.experience = w.availability = 1; sum = w.skills + 2; }
    const share = { skills: w.skills / sum, experience: w.experience / sum, availability: w.availability / sum };
    const rows = result.pool.map(a => Object.assign({}, a, {
      score: a.factor * (share.skills * a.dims.skills + share.experience * a.dims.experience + share.availability * a.dims.availability)
    }));
    rows.sort((a, b) => b.score - a.score || b.p.years - a.p.years || (a.p.name < b.p.name ? -1 : 1));
    return { share, rows };
  }

  /** Full run: status is 'ok', 'empty', 'unclear' or 'nomatch'. */
  function match(text) {
    text = String(text || '');
    if (!text.trim()) return { status: 'empty' };
    const req = extract(text), qvec = vector(req.terms);
    let pool = PEOPLE.map((p, i) => assess(p, i, req, qvec));
    const asks = req.reqs.some(r => r.kind === 'must' || r.kind === 'nice');
    const similar = pool.some(a => a.sim >= 0.2);
    if (!req.reqs.length && !similar) return { status: 'unclear', req };
    if (req.skills.length) {
      const firm = req.skills.filter(s => s.kind === 'must'), nobody = req.skills.filter(s => !PEOPLE.some(p => coverSkill(p, s.id).score > 0));
      if (!pool.some(a => a.cover >= WEAK) || firm.length && firm.every(s => nobody.includes(s))) return { status: 'nomatch', req, nobody };
      return { status: 'ok', req, pool, useSkills: true, nobody };
    }
    if (!asks && !similar) return { status: 'unclear', req, onlyNo: true };
    if (!asks) pool = pool.filter(a => a.sim >= 0.05); // wording is all there is to go on
    return { status: 'ok', req, pool, useSkills: similar, nobody: [], thin: true };
  }

  /* ---------- Window ---------- */

  const P = 'ak-matcher-';
  const CSS = `
.${P}root{container-type:inline-size;padding:0 10px 10px;font-size:13px}
.${P}note{position:sticky;top:0;z-index:2;margin:0 -10px 10px;padding:6px 10px;background:#ffffe1;border-bottom:1px solid #808080;font-size:12px;line-height:1.35}
.${P}grid{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}
.${P}col{display:flex;flex-direction:column;gap:10px;min-width:0}
@container (min-width:640px){.${P}grid{grid-template-columns:minmax(0,5fr) minmax(0,6fr);align-items:start}.${P}readbox{order:1}}
.${P}root [hidden]{display:none}
.${P}samples{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px}
.${P}samples .btn{min-height:32px;padding:2px 10px;font-size:12px}
.${P}samples .btn[aria-pressed=true]{border-color:#404040 #fff #fff #404040;box-shadow:inset 1px 1px 0 #808080;background:#e3e3e3;font-weight:700}
.${P}lab{display:block;margin:0 0 4px}
.${P}text{display:block;width:100%;min-height:112px;padding:6px 8px;resize:vertical;font:13px/1.45 Tahoma,Verdana,sans-serif;color:#000;border-radius:0}
.${P}text:focus-visible{outline:2px solid var(--title,#000080);outline-offset:0}
.${P}go{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}
.${P}go .btn{font-weight:700}
.${P}root .btn:focus-visible{outline:1px dotted #000;outline-offset:-5px}
.${P}read{padding:6px 8px;line-height:1.9;overflow-wrap:anywhere;white-space:pre-wrap;max-height:220px;overflow:auto}
.${P}read:focus-visible{outline:2px solid var(--title,#000080)}
.${P}root mark{padding:1px 3px;color:#000;background:#cfe3ff;border-bottom:2px solid #1d4f9c}
.${P}chips{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0 0;padding:0;list-style:none}
.${P}chips .chip{background:#cfe3ff}
.${P}root .${P}k-exp{background:#ffe9a8;border-bottom-color:#7a5800}
.${P}root .${P}k-time{background:#cdeccb;border-bottom-color:#22641e}
.${P}root .${P}k-fit{background:#eed9f7;border-bottom-color:#6d2f87}
.${P}root .${P}k-no{background:#ffd3d0;border-bottom-color:#a01010;text-decoration:line-through}
.${P}root .${P}k-off{background:#e4e4e4;border-bottom-color:#606060}
.${P}root .chip.${P}k-no{text-decoration:none}
.${P}w{display:grid;grid-template-columns:84px minmax(0,1fr) 40px;align-items:center;gap:8px;min-height:32px}
.${P}w input{width:100%;height:32px;margin:0;accent-color:var(--title,#000080);cursor:pointer}
.${P}w input:focus-visible{outline:1px dotted #000}
.${P}w output{text-align:right}
.${P}hint{margin:6px 0 0;font-size:12px;color:#303030}
.${P}list{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}
.${P}card{padding:8px;background:#fff}
.${P}top{display:flex;align-items:flex-start;gap:8px}
.${P}rank{flex:none;min-width:22px;font-size:26px;line-height:1;color:var(--title,#000080)}
.${P}who{flex:1;min-width:0}
.${P}who h4{margin:0;font-size:14px}
.${P}who p{margin:0;font-size:12px;color:#404040}
.${P}card .btn{flex:none;min-height:32px;padding:2px 10px;font-size:12px}
.${P}bar{display:flex;align-items:center;gap:8px;margin-top:6px}
.${P}track{flex:1;height:16px;padding:1px;overflow:hidden}
.${P}fill{height:100%;width:0;background:repeating-linear-gradient(90deg,var(--title,#000080) 0 8px,transparent 8px 10px)}
.${P}num{flex:none;min-width:52px;text-align:right;font-weight:700}
.${P}why{margin-top:8px;padding-top:8px;border-top:1px solid #c0c0c0}
.${P}why dl{display:grid;grid-template-columns:88px minmax(0,1fr);gap:4px 8px;margin:0}
.${P}why dt{font-weight:700}
.${P}why dd{margin:0}
.${P}why dd div+div{margin-top:2px}
.${P}parts{margin:8px 0 0;font-size:12px;color:#303030}
.${P}msg{padding:12px;background:#fff}
.${P}msg p{margin:0}
.${P}msg p+p{margin-top:6px}
.${P}move{transition:width .3s}
`;
  const KIND = { skill: ['Skill', ''], domain: ['Industry', 'exp'], level: ['Level', 'exp'], years: ['Experience', 'exp'], start: ['Availability', 'time'], days: ['Time', 'time'], lang: ['Language', 'fit'], place: ['Location', 'fit'], work: ['Location', 'fit'] };
  const kindClass = r => r.kind === 'exclude' ? P + 'k-no' : r.kind === 'off' ? P + 'k-off' : KIND[r.type][1] ? P + 'k-' + KIND[r.type][1] : '';
  const HELP = 'Try naming a skill (Java, Power BI, project management), a level (senior), a language, a city or a start month.';

  // Small DOM helper. Text always goes in as text, never as HTML.
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(k => { if (k === 'class') el.className = attrs[k]; else el.setAttribute(k, attrs[k]); });
    kids.flat().forEach(k => { if (k !== null && k !== undefined) el.append(k); });
    return el;
  }

  let uid = 0;
  function mount(el, sys) {
    sys = sys || {};
    if (!document.getElementById('ak-matcher-css')) { const st = h('style', { id: 'ak-matcher-css' }); st.textContent = CSS; document.head.append(st); }
    const id = P + (++uid) + '-', play = n => { try { if (sys.play) sys.play(n); } catch (e) { /* sound is optional */ } };
    const reduced = () => { try { return sys.reduced ? !!sys.reduced() : matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
    const weights = Object.assign({}, DEFAULTS), open = new Set(), cards = new Map();
    let result = null, ranText = '', sayTimer = 0;

    const area = h('textarea', { class: 'sunken ' + P + 'text', id: id + 'text', maxlength: '1500', spellcheck: 'false', 'aria-describedby': id + 'state' });
    const sampleBtns = SAMPLES.map(([name, text]) => {
      const b = h('button', { type: 'button', class: 'btn', 'aria-pressed': 'false' }, name);
      b.addEventListener('click', () => { area.value = text; edited(); play('click'); });
      return b;
    });
    const find = h('button', { type: 'button', class: 'btn' }, 'Find consultants');
    const state = h('span', { id: id + 'state', class: P + 'hint', style: 'margin:0' });
    const read = h('div', { class: 'sunken ' + P + 'read', tabindex: '0', role: 'group', 'aria-label': 'Request with requirements highlighted' });
    const chips = h('ul', { class: P + 'chips', 'aria-label': 'Requirements found' });
    const readBox = h('fieldset', { class: P + 'readbox', hidden: '' }, h('legend', {}, 'What was understood'), read, chips);

    const sliders = {}, outs = {};
    const rowsW = [['skills', 'Skills'], ['experience', 'Experience'], ['availability', 'Availability']].map(([key, label]) => {
      const input = sliders[key] = h('input', { type: 'range', min: '0', max: '100', step: '5', id: id + key });
      outs[key] = h('output', { for: id + key });
      input.value = weights[key];
      input.addEventListener('input', () => { weights[key] = +input.value; showWeights(); draw(true); });
      return h('div', { class: P + 'w' }, h('label', { for: id + key }, label), input, outs[key]);
    });
    const reset = h('button', { type: 'button', class: 'btn', style: 'min-height:32px;margin-top:6px' }, 'Reset weights');
    reset.addEventListener('click', () => { Object.assign(weights, DEFAULTS); Object.keys(sliders).forEach(k => { sliders[k].value = weights[k]; }); showWeights(); draw(true); play('click'); });
    const weightHint = h('p', { class: P + 'hint' });

    const listEl = h('ol', { class: P + 'list' });
    const msg = h('div', { class: 'sunken ' + P + 'msg' });
    const listHint = h('p', { class: P + 'hint' });
    const live = h('div', { role: 'status', style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)' });

    const root = h('div', { class: P + 'root' },
      h('p', { class: P + 'note' }, h('strong', {}, 'Simplified browser demo. '), 'Invented people, its own simple scoring, no client code or data. Demo date: 1 January.'),
      h('div', { class: P + 'grid' },
        h('div', { class: P + 'col' },
          h('fieldset', {}, h('legend', {}, 'Client request'),
            h('div', { class: P + 'samples', role: 'group', 'aria-label': 'Sample requests' }, sampleBtns),
            h('label', { class: P + 'lab', for: id + 'text' }, 'Pick a sample above or write your own:'), area,
            h('div', { class: P + 'go' }, find, state)),
          readBox,
          h('fieldset', {}, h('legend', {}, 'What matters most'), rowsW, weightHint, reset)),
        h('div', { class: P + 'col' }, h('fieldset', {}, h('legend', {}, 'Shortlist'), msg, listEl, listHint))),
      live);
    root.style.position = 'relative';

    function say(text, wait) { clearTimeout(sayTimer); sayTimer = setTimeout(() => { live.textContent = text; }, wait || 50); }
    function edited() {
      sampleBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(area.value === SAMPLES[i][1])));
      state.textContent = ranText && area.value !== ranText ? 'Request changed. Press Find consultants to update.' : '';
    }
    function showWeights() {
      const useSkills = !result || result.status !== 'ok' || result.useSkills;
      const sh = rank({ useSkills, pool: [] }, weights).share;
      Object.keys(outs).forEach(k => { outs[k].textContent = pct(sh[k]) + '%'; sliders[k].setAttribute('aria-valuetext', pct(sh[k]) + '% of the score'); });
      sliders.skills.disabled = !useSkills;
      weightHint.textContent = !useSkills ? 'No skills were found in the request, so skills are left out of the score.'
        : weights.skills + weights.experience + weights.availability === 0 ? 'Everything is at zero, so all three count equally.' : 'Move a slider and the shortlist re-ranks.';
    }

    function drawRequest(req) {
      read.textContent = ''; chips.textContent = '';
      readBox.hidden = !req;
      if (!req) return;
      let at = 0;
      req.hits.forEach(r => {
        if (r.s < at) return; // one word can carry two meanings; mark it once
        read.append(req.text.slice(at, r.s), h('mark', { class: kindClass(r), title: KIND[r.type][0] + ': ' + r.label }, req.text.slice(r.s, r.e)));
        at = r.e;
      });
      read.append(req.text.slice(at));
      req.reqs.forEach(r => {
        const tail = r.kind === 'nice' ? ' (nice to have)' : r.kind === 'off' ? ' (not needed)' : '';
        chips.append(h('li', { class: 'chip ' + kindClass(r) }, (r.kind === 'exclude' ? 'Ruled out: ' : KIND[r.type][0] + ': ') + r.label + (r.typo ? ' (spelling corrected)' : '') + tail));
      });
      if (!req.reqs.length) chips.append(h('li', {}, 'No clear requirements found.'));
    }

    function card(a) {
      let c = cards.get(a.p.id);
      if (c) return c;
      const p = a.p, wid = id + 'why-' + p.id;
      c = { rank: h('span', { class: 'pix ' + P + 'rank' }), fill: h('div', { class: P + 'fill' }), num: h('span', { class: P + 'num' }), why: h('div', { class: P + 'why', id: wid }), fresh: true };
      c.btn = h('button', { type: 'button', class: 'btn', 'aria-controls': wid, 'aria-label': 'Why ' + p.name }, 'Why');
      c.btn.addEventListener('click', () => { if (open.has(p.id)) open.delete(p.id); else open.add(p.id); toggle(c, p.id); play('click'); });
      c.li = h('li', { class: 'sunken ' + P + 'card' },
        h('div', { class: P + 'top' }, c.rank, h('div', { class: P + 'who' }, h('h4', {}, p.name), h('p', {}, p.role + ', ' + PLACES[p.city][0] + ', ' + p.years + ' years')), c.btn),
        h('div', { class: P + 'bar' }, h('div', { class: 'sunken ' + P + 'track', 'aria-hidden': 'true' }, c.fill), c.num), c.why);
      cards.set(p.id, c);
      return c;
    }
    function toggle(c, pid) { const on = open.has(pid); c.why.hidden = !on; c.btn.setAttribute('aria-expanded', String(on)); c.btn.textContent = on ? 'Hide' : 'Why'; }
    function fillWhy(c, a, share) {
      const w = a.why, dl = h('dl'), row = (name, items) => { if (items.length) dl.append(h('dt', {}, name), h('dd', {}, items.map(t => h('div', {}, t)))); };
      row('Matched', w.matched); row('Partial', w.partial); row('Missing', w.missing);
      row('Experience', w.experience); row('Availability', w.availability); row('Fits', w.fit); row('Held back', w.cuts);
      const bits = [];
      if (share.skills) bits.push('skills ' + pct(a.dims.skills));
      bits.push('experience ' + pct(a.dims.experience), 'availability ' + pct(a.dims.availability));
      c.why.replaceChildren(dl, h('p', { class: P + 'parts' }, 'Out of 100: ' + list(bits) + '.' + (a.factor < 1 ? ' Then ' + pct(1 - a.factor) + '% taken off.' : '')));
    }

    function draw(live2) {
      if (!result || result.status !== 'ok') return;
      const { rows, share } = rank(result, weights), top = rows.slice(0, 5), calm = reduced() || !listEl.animate;
      const before = new Map();
      if (live2 && !calm) [...listEl.children].forEach(li => before.set(li, li.getBoundingClientRect().top));
      const want = top.map((a, i) => {
        const c = card(a), score = pct(a.score);
        c.rank.textContent = i + 1; c.num.textContent = score + ' / 100';
        c.fill.classList.toggle(P + 'move', !calm);
        c.fill.style.width = score + '%';
        fillWhy(c, a, share); toggle(c, a.p.id);
        return c.li;
      });
      if (want.some((li, i) => listEl.children[i] !== li) || listEl.children.length !== want.length) listEl.replaceChildren(...want);
      if (live2 && !calm) want.forEach(li => {
        if (!before.has(li)) { li.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); return; }
        const d = before.get(li) - li.getBoundingClientRect().top;
        if (Math.abs(d) > 1) li.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      });
      say('Top match: ' + top[0].p.name + ', ' + pct(top[0].score) + ' of 100.', live2 ? 500 : 50);
    }

    function showMessage(...lines) { msg.replaceChildren(...lines.map(t => h('p', {}, t))); msg.hidden = !lines.length; }

    function run() {
      const text = area.value;
      result = match(text); ranText = text; open.clear(); cards.clear();
      listEl.replaceChildren(); listHint.textContent = ''; state.textContent = '';
      drawRequest(result.req);
      showWeights();
      if (result.status === 'ok') {
        const notes = [];
        if (result.nobody.length) notes.push('Nobody here has ' + list(result.nobody.map(s => s.label), 'or') + '.');
        if (result.thin && !result.useSkills) notes.push('No skills found, so this ranking only uses experience, availability, language and place.');
        else if (result.thin) notes.push('No specific skills found, so this ranking leans on similar wording. Add a skill for a better match.');
        showMessage(...notes);
        const first = rank(result, weights).rows; open.add(first[0].p.id);
        listHint.textContent = first.length < 5 ? 'Only ' + first.length + ' of ' + PEOPLE.length + ' people have something relevant to offer.'
          : 'Best 5 of ' + PEOPLE.length + ' invented consultants.' + (result.useSkills && first.slice(0, 5).some(a => a.cover !== null && a.cover < WEAK) ? ' The last ones are weak matches that fill up the list.' : '');
        draw(false); play('ding');
      } else {
        const lines = result.status === 'empty' ? ['Write a request first, or pick one of the samples.']
          : result.status === 'nomatch' ? ['Nobody in this small demo team covers ' + list(result.req.skills.map(s => s.label), 'or') + '.', 'Try a related skill, or remove one of the requirements.']
            : result.onlyNo ? ['The request only says what you do not need.', HELP] : ['I could not find any requirements in that text.', HELP];
        showMessage(...lines); say(lines.join(' ')); play('error');
        if (result.status === 'empty') area.focus();
      }
      // On a narrow window the answer is below the fold, so bring it into view.
      // Scroll only this window, not the desktop behind it.
      if (result.req && root.clientWidth < 640) {
        const to = result.status === 'ok' ? readBox : msg, gap = root.firstChild.offsetHeight + 8;
        el.scrollTo({ top: el.scrollTop + to.getBoundingClientRect().top - el.getBoundingClientRect().top - gap, behavior: reduced() ? 'auto' : 'smooth' });
      }
    }

    find.addEventListener('click', run);
    area.addEventListener('input', edited);
    area.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } });
    area.value = SAMPLES[0][1];
    edited(); showWeights();
    showMessage('Press Find consultants to rank ' + PEOPLE.length + ' invented people against the request.', 'Each result shows why it was picked and what is missing.');
    el.append(root);
    return {
      destroy() { clearTimeout(sayTimer); result = null; cards.clear(); root.remove(); },
      focus() { area.focus({ preventScroll: true }); }
    };
  }

  window.AK = window.AK || {}; window.AK.apps = window.AK.apps || {};
  window.AK.apps.matcher = {
    id: 'matcher', title: 'Consultant_Matcher.exe', short: 'Matcher',
    icon: '<rect x="1" y="1" width="10" height="13" fill="#fff"/><path d="M1 1h10v1H1zM1 13h10v1H1zM1 1h1v13H1zM10 1h1v13h-1z" fill="#000"/><rect x="4" y="3" width="3" height="3" fill="#000080"/><rect x="3" y="7" width="5" height="2" fill="#000080"/><rect x="3" y="10" width="4" height="1" fill="#808080"/><path d="M9 6h4v1H9zM9 11h4v1H9zM8 7h1v4H8zM13 7h1v4h-1z" fill="#000"/><rect x="9" y="7" width="4" height="4" fill="#9fd8ff"/><path d="M13 12h1v1h-1zM14 13h1v1h-1zM15 14h1v1h-1z" fill="#000"/><path d="M10 7h1v1h-1zM9 8h1v1H9z" fill="#fff"/>',
    width: 860, height: 620,
    mount,
    engine: { match, rank, extract, SAMPLES, PEOPLE } // pure functions, handy for testing
  };
})();
