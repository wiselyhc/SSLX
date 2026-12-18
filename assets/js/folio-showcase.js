const FALLBACK_ARTICLES = [
  { id: 'folio-preview-1', date: '9 January 2011', title: 'Opening of the Independence Referendum (9 January 2011)', summary: 'Voting in the Southern Sudan self-determination referendum began on 9 January 2011 under the CPA.', folder: 'folder-2011', citationStatus: 'research-draft' },
  { id: 'folio-preview-2', date: '18–30 August 1955', title: 'The Torit Mutiny (18 August 1955)', summary: 'On 18 August 1955, soldiers of the Equatoria Corps mutinied at Torit amid tensions in the final months of the Anglo-Egyptian administration.', folder: 'folder-civilwars', citationStatus: 'research-draft' },
  { id: 'folio-preview-3', date: 'January 2012', title: 'The 2012 Oil Production Shutdown (January 2012)', summary: 'In January 2012, South Sudan began shutting down oil production after negotiations with Sudan over transit and processing fees collapsed.', folder: 'folder-post2012', citationStatus: 'research-draft' },
  { id: 'folio-preview-4', date: '2012–2015', title: 'The $4 Billion Missing Funds & Forged Presidential Seal Scandals', summary: 'In May 2012, President Salva Kiir wrote to officials describing an estimated US$4 billion in public funds as missing.', folder: 'folder-scams', citationStatus: 'research-draft' },
  { id: 'folio-preview-5', date: '12.1', title: 'The Shilluk (Chollo) Kingdom', summary: 'The Shilluk/Chollo kingship is a living customary institution, not a sovereign state.', folder: 'folder-kingdoms', citationStatus: 'research-draft' },
  { id: 'folio-preview-6', date: '1975', title: 'Juba Teaching Hospital', summary: 'Juba Teaching Hospital is a government teaching hospital in Juba and one of the national Ministry of Health’s teaching hospitals.', folder: 'folder-institutions-infra', citationStatus: 'research-draft' },
  { id: 'folio-preview-7', date: '2011–2026', title: 'Victims of War: Children, Women, Men & Soldiers Killed', summary: 'Conflict has killed, injured, displaced, and separated civilians across South Sudan, while combatants have also suffered substantial losses.', folder: 'folder-women-children', citationStatus: 'research-draft' },
  { id: 'folio-preview-8', date: 'December 2013 onward', title: 'December 2013: The Outbreak of War and Investigations', summary: 'Fighting broke out in Juba on 15 December 2013 during a period of political conflict within the SPLM.', folder: 'folder-civilwars', citationStatus: 'research-draft' },
  { id: 'folio-preview-9', date: 'Traditional–2026', title: 'Juba Arabic', summary: 'A language record in the archive’s peoples and languages collection.', folder: 'folder-peoples-languages', citationStatus: 'research-draft' },
  { id: 'folio-preview-10', date: '2025', title: 'Jakony Business News', summary: 'A South Sudan-related broadcaster, news outlet or publication catalogued in the archive.', folder: 'folder-sports-arts-diaspora', citationStatus: 'research-draft' },
];

const FOLDER_LABELS = {
  'folder-2011': 'Independence',
  'folder-civilwars': 'Conflict & peace',
  'folder-counties-cities': 'Places & communities',
  'folder-institutions-infra': 'Institutions',
  'folder-kingdoms': 'Culture & kingdoms',
  'folder-peoples-languages': 'People & language',
  'folder-politicians': 'Politics & leadership',
  'folder-post2012': 'Contemporary history',
  'folder-pre1955': 'Earlier histories',
  'folder-scams': 'Accountability',
  'folder-sports-arts-diaspora': 'Arts, sport & diaspora',
  'folder-timeline-2012-2026': 'Annual chronology',
  'folder-tribes': 'Peoples & communities',
  'folder-women-children': 'Women, children & conflict',
};

const FOLDER_SEQUENCE = [
  'folder-post2012','folder-scams','folder-women-children','folder-sports-arts-diaspora','folder-politicians',
  'folder-timeline-2012-2026','folder-counties-cities','folder-institutions-infra','folder-peoples-languages','folder-timeline-2012-2026',
];
const FOLDER_TARGET_YEARS = [2012,2013,2015,2016,2018,2020,2021,2023,2024,2026];
const TOPIC_ACCENTS = ['#9d3e31', '#58706a', '#b18a47', '#526b83', '#88729a', '#697a4e', '#a76e52', '#4d7b78', '#75594a', '#737276'];
const TOPIC_TERMS = [
  ['assassination', ['assassin', 'murder', 'killed', 'killing']],
  ['corruption', ['corruption', 'scam', 'fraud', 'embezzlement', 'accountability', 'dura']],
  ['conflict', ['war', 'conflict', 'peace', 'civil', 'military', 'armed', 'clash']],
  ['culture', ['culture', 'tribe', 'ethnic', 'language', 'community', 'kingdom', 'tradition']],
  ['politics', ['president', 'minister', 'governor', 'politic', 'leadership', 'government']],
  ['women', ['women', 'woman', 'girl', 'youth', 'children']],
];
const $ = (root, selector) => typeof root === 'string' ? selector.querySelector(root) : root.querySelector(selector);
const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const x = clamp(value); return x * x * (3 - 2 * x); };
const yearsIn = entry => { const values=(String(entry.date||'').match(/(?:18|19|20)\d{2}/g)||[]).map(Number);if(values.length>=2&&Math.max(...values)-Math.min(...values)<=80)return Array.from({length:Math.max(...values)-Math.min(...values)+1},(_,i)=>Math.min(...values)+i);return values; };
const articleYear = entry => entry.folioFeaturedYear||yearsIn(entry).find(year=>year>=2012&&year<=2026)||yearsIn(entry)[0]||null;
const entryTopic = entry => {
  const folder = String(entry.folder || '').toLowerCase();
  if (FOLDER_LABELS[folder]) return FOLDER_LABELS[folder];
  const text = `${entry.title || ''} ${entry.summary || ''} ${entry.people || ''}`.toLowerCase();
  return TOPIC_TERMS.find(([, terms]) => terms.some(term => text.includes(term)))?.[0] || 'Archive record';
};
const topicTags = entry => {
  const text = `${entry.title || ''} ${entry.summary || ''} ${entry.people || ''} ${entry.folder || ''}`.toLowerCase();
  const tags = TOPIC_TERMS.filter(([, terms]) => terms.some(term => text.includes(term))).map(([name]) => name);
  if (!tags.length) tags.push(entryTopic(entry));
  return tags.slice(0, 3);
};
const verificationLabel = entry => {
  const status = String(entry.citationStatus || '');
  return /reviewed|verified|primary .* source/i.test(status)
    ? 'Reviewed · caveats recorded'
    : 'Legacy entry · Unverified';
};

function pickFeatured(entries) {
  const used=new Set(),selected=[],usedFolders=new Set(),usedTopics=new Set();
  FOLDER_TARGET_YEARS.forEach((target,index)=>{
    const preferred=FOLDER_SEQUENCE[index];
    const dated=entries.filter(entry=>!used.has(String(entry.id))&&yearsIn(entry).includes(target));
    const pool=dated.length?dated:entries.filter(entry=>!used.has(String(entry.id))&&yearsIn(entry).some(year=>year>=2012&&year<=2026));
    pool.sort((a,b)=>{
      const folderA=String(a.folder||'').toLowerCase(),folderB=String(b.folder||'').toLowerCase();
      const topicA=entryTopic(a),topicB=entryTopic(b);
      const scoreA=(folderA===preferred?-18:0)+(usedFolders.has(folderA)?9:0)+(usedTopics.has(topicA)?4:0)+Math.min(...yearsIn(a).map(year=>Math.abs(year-target)),99);
      const scoreB=(folderB===preferred?-18:0)+(usedFolders.has(folderB)?9:0)+(usedTopics.has(topicB)?4:0)+Math.min(...yearsIn(b).map(year=>Math.abs(year-target)),99);
      return scoreA-scoreB||String(a.title).localeCompare(String(b.title));
    });
    let chosen=pool[0];
    if(!chosen){const any=entries.find(entry=>!used.has(String(entry.id)));chosen=any}
    if(chosen){used.add(String(chosen.id));usedFolders.add(String(chosen.folder||''));usedTopics.add(entryTopic(chosen));selected.push({...chosen,folioFeaturedYear:target})}
  });
  return selected.slice(0,10);
}

function splitText(text, pageCount = 10) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return Array(pageCount).fill('');
  const size = Math.ceil(words.length / pageCount);
  return Array.from({ length: pageCount }, (_, index) => words.slice(index * size, (index + 1) * size).join(' '));
}
function archiveCitation(entry) {
  const url = new URL(window.location.href);
  url.hash = `article=${encodeURIComponent(entry.id)}`;
  return `${entry.title}. ${entry.date || 'Undated'}. South Sudan — Historical Archive. ${url.toString()}`;
}
function pageBlock(kind, content, className = '') {
  const page = make('section', `folio-page ${className}`.trim());
  page.append(make('span', 'folio-page-mark', kind));
  if (Array.isArray(content)) content.forEach(node => page.append(node));
  else {
    const text = make('p', 'folio-page-copy', content);
    text.dir = 'auto';
    page.append(text);
  }
  return page;
}
function makeFolioSpread(entry, index, left, right) {
  const spread = make('div', 'folio-spread-leaf');
  spread.dataset.spreadIndex = String(index);
  const leftPage = pageBlock(index === 0 ? 'ARCHIVE COPY' : `FIELD NOTES · ${String(index * 2).padStart(2, '0')}`, left, 'folio-page-left');
  const rightPage = pageBlock(index === 0 ? 'TITLE PAGE · SOUTH SUDAN' : `FIELD NOTES · ${String(index * 2 + 1).padStart(2, '0')}`, right, 'folio-page-right');
  spread.append(leftPage, rightPage);
  return spread;
}
function spreadPages(entry) {
  const sourceText = entry.body || entry.summary || '';
  const pages = splitText(sourceText, 10);
  const pageContent = text => text || 'No additional article text is supplied on this page. Consult the source notes and editorial caveat before drawing conclusions.';
  const openingLeft = [
    make('p', 'folio-page-date', entry.date || 'Undated'),
    (() => { const wrap=make('div','folio-page-tags'); topicTags(entry).forEach(tag=>wrap.append(make('span','folio-tag',tag))); return wrap; })(),
    make('span', 'folio-verification', verificationLabel(entry)),
    make('p', 'folio-source-reminder', 'Source transparency: inclusion is not independent confirmation. Consult linked material and retain the record’s caveats.'),
  ];
  const openingRight = [
    make('h3', 'folio-spread-title', entry.title || 'Untitled archive entry'),
    make('p', 'folio-page-date', `${entry.eraLabel || entry.era || 'Historical record'} · ${entry.location || entry.place || 'South Sudan'}`),
    make('p', 'folio-excerpt', entry.summary || entry.description || 'No summary supplied. Open the full record for its text and source notes.'),
  ];
  openingRight[0].dir = 'auto'; openingRight[2].dir = 'auto';
  const result = [makeFolioSpread(entry, 0, openingLeft, openingRight)];
  for (let spread = 0; spread < 5; spread++) {
    result.push(makeFolioSpread(entry, spread + 1,
      [make('p', 'folio-page-copy', pageContent(pages[spread * 2]))],
      [make('p', 'folio-page-copy', pageContent(pages[spread * 2 + 1]))]));
    result.at(-1).querySelectorAll('.folio-page-copy').forEach(node => { node.dir='auto'; node.classList.add('folio-excerpt'); });
  }
  const sources = (entry.sources || []).slice(0, 5).map(source => make('li', '', source.title || source.url || 'Source record'));
  if (!sources.length) sources.push(make('li', '', 'No structured citation is attached to this legacy entry.'));
  const sourceList = make('ul', 'folio-source-list'); sources.forEach(source => sourceList.append(source));
  const colophonLeft = [make('p', 'folio-page-copy', 'SOURCE TRANSPARENCY'), sourceList, make('span', 'folio-verification', verificationLabel(entry))];
  const colophonRight = [
    make('h3', 'folio-spread-title', 'Research with care'),
    make('p', 'folio-page-copy', 'Treat this archive entry as a starting point. Check claims against primary and specialist sources; keep uncertainty and attribution visible.'),
  ];
  const citationButton = make('button', 'folio-inline-read folio-copy-citation', 'Copy citation'); citationButton.type='button'; citationButton.dataset.folioAction='citation';
  const suggestButton = make('button', 'folio-inline-read folio-suggest-edit', 'Suggest an edit ↗'); suggestButton.type='button'; suggestButton.dataset.folioAction='suggest';
  const readButton = make('button', 'folio-inline-read', 'Read full article ↗'); readButton.type='button'; readButton.dataset.folioAction='read'; readButton.disabled=Boolean(entry.id?.startsWith('folio-preview'));
  colophonRight.push(readButton, citationButton, suggestButton);
  result.push(makeFolioSpread(entry, 6, colophonLeft, colophonRight));
  return result;
}

function createFolio(entry, index, isPreview = false) {
  const card = make('article', 'folio-card');
  card.dataset.folioIndex = String(index);
  card.dataset.folioId = String(entry.id || `preview-${index + 1}`);
  card.setAttribute('role', 'group');
  card.setAttribute('aria-roledescription', 'archive article folio');
  card.setAttribute('aria-label', `${index + 1} of 10: ${entry.title || 'Featured archive article'}`);
  card.tabIndex = -1;
  const folderAccent = { 'folder-pre1955':'#765a46', 'folder-civilwars':'#9d3e31', 'folder-2011':'#b18a47', 'folder-post2012':'#526b83', 'folder-scams':'#88729a', 'folder-women-children':'#a76e52', 'folder-kingdoms':'#697a4e', 'folder-peoples-languages':'#4d7b78', 'folder-politicians':'#75594a', 'folder-timeline-2012-2026':'#737276' };
  card.style.setProperty('--folio-accent', folderAccent[String(entry.folder || '').toLowerCase()] || TOPIC_ACCENTS[index % TOPIC_ACCENTS.length]);
  const spread = make('div', 'folio-spread');
  spreadPages(entry).forEach((leaf, pageIndex) => { leaf.dataset.spreadIndex=String(pageIndex);leaf.hidden=pageIndex!==0;if(pageIndex===0)leaf.classList.add('is-current');spread.append(leaf); });
  const cover = make('button', 'folio-cover');
  cover.type = 'button'; cover.dataset.folioAction = 'open'; cover.setAttribute('aria-label', `Open ${entry.title || 'featured archive article'}`); cover.disabled = isPreview;
  cover.append(make('span', 'folio-cover-spine', ''), make('span', 'folio-cover-stamp', entry.folioFeaturedYear || yearsIn(entry).at(-1) || 'ARCHIVE'), make('span', 'folio-cover-category', entryTopic(entry)));
  const title = make('span', 'folio-cover-title', entry.title || 'Featured archive article'); title.dir='auto'; cover.append(title, make('span','folio-cover-date',entry.date||'Undated'), make('span','folio-cover-foot',`SOUTH SUDAN · ${entry.code || entry.id || 'ARCHIVE FOLIO'}`));
  const turnLeaf=make('div','folio-turn-leaf');turnLeaf.setAttribute('aria-hidden','true');turnLeaf.innerHTML='<div class="folio-turn-front"></div><div class="folio-turn-back"></div>';
  card.append(spread, turnLeaf, cover);
  if (isPreview) card.dataset.preview='true';
  card.addEventListener('click', event => { if (event.target.closest('button')) return; card.dispatchEvent(new CustomEvent('folio:activate',{bubbles:true,detail:{index}})); });
  card.addEventListener('keydown', event => { if ((event.key==='Enter'||event.key===' ')&&event.target===card){event.preventDefault();card.dispatchEvent(new CustomEvent('folio:activate',{bubbles:true,detail:{index}}));} });
  card.addEventListener('folio:activate', event => { if(event.target===card)card.dispatchEvent(new CustomEvent('folio:jump',{bubbles:true,detail:{index,openIfActive:true}})); });
  return card;
}

function paint(root, entries, preview = false) {
  const field = $(root, '#folioField');
  const rail = $(root, '#folioJumpRail');
  const indexRail = $(root, '#folioIndexRail');
  const overviewGrid = $(root, '#folioOverviewGrid');
  field.replaceChildren();
  rail.replaceChildren();
  indexRail.replaceChildren();
  overviewGrid.replaceChildren();
  entries.forEach((entry, index) => {
    const card = createFolio(entry, index, preview);
    if (preview) {
      const active = index === 0;
      card.classList.toggle('is-active', active);
      card.classList.toggle('is-open', active);
      card.setAttribute('aria-hidden', String(!active));
      card.querySelector('.folio-spread-leaf')?.classList.add('is-current');
      card.style.setProperty('--folio-x', `${index % 2 ? 33 : -33}vw`);
      card.style.setProperty('--folio-y', `${((index % 5) - 2) * 10}vh`);
      card.style.setProperty('--folio-z', `${-250 - (index % 5) * 60}px`);
      card.style.setProperty('--folio-opacity', active ? '1' : '.35');
      card.style.setProperty('--folio-scale', active ? '1' : '.64');
      card.style.setProperty('--folio-turn', active ? '-165deg' : '0deg');
    }
    field.append(card);
    const button = make('button', 'folio-jump', String(index + 1).padStart(2, '0'));
    button.type = 'button';
    button.dataset.folioIndex = String(index);
    button.setAttribute('aria-label', `Show article ${index + 1}: ${entry.title || 'Featured archive article'}`);
    button.disabled = preview;
    rail.append(button);
    const tick = make('button', 'folio-tick'); tick.type='button'; tick.dataset.folioIndex=String(index); tick.disabled=preview;
    tick.setAttribute('aria-label', `Jump to article ${index+1}: ${entry.title || 'Featured archive article'}`);
    tick.append(make('span','folio-tick-title',entry.title||'Archive article'),make('i','folio-tick-mark',String(index+1).padStart(2,'0'))); indexRail.append(tick);
    const overview = make('button','folio-overview-card'); overview.type='button'; overview.dataset.folioIndex=String(index); overview.disabled=preview;
    overview.append(make('span','folio-overview-number',String(index+1).padStart(2,'0')),make('strong','',entry.title||'Featured archive article'),make('small','',`${entry.date||'Undated'} · ${entryTopic(entry)}`)); overviewGrid.append(overview);
  });
  const dots=$(root, '#folioSpreadDots');
  dots.replaceChildren(...Array.from({length:7},(_,index)=>{const dot=make('i','folio-spread-dot');dot.setAttribute('aria-hidden','true');dot.dataset.spreadIndex=String(index);return dot}));
  $(root, '#folioLoadingStatus').hidden = !preview;
  $(root, '#folioLoadingStatus').textContent = preview ? 'Showing a preview while archive records load.' : `${entries.length} featured archive records loaded.`;
  if (preview) {
    const first = entries[0];
    $(root, '#folioPosition').textContent = '01 / 10';
    $(root, '#folioDetailsHeading').textContent = first.title;
    $(root, '#folioDetailsHeading').dir = 'auto';
    $(root, '#folioDetailDate').textContent = first.date;
    $(root, '#folioDetailTopic').textContent = entryTopic(first);
    $(root, '#folioDetailSummary').textContent = first.summary;
    $(root, '#folioDetailSummary').dir = 'auto';
    $(root, '#folioDetailStatus').textContent = verificationLabel(first);
  }
  $(root, '#folioReadButton').disabled = preview;
  $(root, '#folioSaveButton').disabled = preview;
  $(root, '#folioTimelineButton').disabled = preview;
  $(root, '#folioPrevious').disabled = preview;
  $(root, '#folioNext').disabled = preview;
}

export function primeFolioFallback(root = document.querySelector('#homeFolioShowcase')) {
  if (!root) return;
  try {
    const theme = JSON.parse(localStorage.getItem('ssarchive:theme')) || 'light';
    const prefersDark = Boolean(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
    document.documentElement.dataset.themeMode = ['light', 'dark', 'system'].includes(theme) ? theme : 'light';
    document.documentElement.dataset.theme = theme === 'dark' || (theme === 'system' && prefersDark) ? 'dark' : 'light';
    const reduce = JSON.parse(localStorage.getItem('ssarchive:reducedMotion')) === true || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    if (reduce) root.closest('#folioRunway')?.classList.add('is-static');
  } catch { /* Keep the first paint in the light, animated default. */ }
  paint(root, FALLBACK_ARTICLES, true);
}

export function createFolioShowcase({ root, entries, getBookmarks, onSave, onRead, onTimeline, onCopyCitation, onSuggestEdit, onThemeToggle, onOpenAccount, getReducedMotion }) {
  if (!root) return null;
  const selected = pickFeatured(entries);
  if (selected.length !== 10) return null;
  const runway = root.closest('#folioRunway');
  const field = $(root, '#folioField');
  const state = { entries:selected, active:0, spread:0, scrollFrame:0, static:false, busy:false, readerOpen:false, overviewOpen:false, readerIndex:0, readerSpread:0, returnFocus:null, bodyOverflow:'', drag:null, dragTurned:false, lastProgress:0, easedProgress:0 };
  paint(root, selected, false);
  const isMobile = () => matchMedia('(max-width: 767px)').matches;
  const isReduced = () => Boolean(getReducedMotion()) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rtl = () => document.documentElement.dir === 'rtl';
  const themeIcon = () => {
    const button=$('#folioThemeToggle',root),dark=document.documentElement.dataset.theme==='dark';
    button.textContent=dark?'☼':'☾';button.setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');button.title=dark?'Switch to light theme':'Switch to dark theme';
  };
  const setCardSpread = (card, spreadIndex, fraction=0, active=false) => {
    const leaves=[...card.querySelectorAll('.folio-spread-leaf')];
    const index=Math.max(0,Math.min(6,spreadIndex));
    leaves.forEach((leaf,leafIndex)=>{
      const current=active&&leafIndex===index,next=active&&leafIndex===index+1&&index<6;
      leaf.classList.toggle('is-current',current);leaf.classList.toggle('is-next',next);
      leaf.setAttribute('aria-hidden',String(!current));leaf.hidden=!current&&!next;
      leaf.querySelectorAll('button').forEach(button=>button.tabIndex=current?0:-1);
    });
    const turner=card.querySelector('.folio-turn-leaf'),turnFront=turner.querySelector('.folio-turn-front'),turnBack=turner.querySelector('.folio-turn-back');
    const from=leaves[index]?.querySelector('.folio-page-right'),to=leaves[Math.min(index+1,6)]?.querySelector('.folio-page-left');
    if(turner.dataset.spread!==String(index)){
      turner.dataset.spread=String(index);turnFront.replaceChildren();turnBack.replaceChildren();
      if(from){const clone=from.cloneNode(true);clone.querySelectorAll('button').forEach(button=>button.remove());turnFront.append(clone)}
      if(to){const clone=to.cloneNode(true);clone.querySelectorAll('button').forEach(button=>button.remove());turnBack.append(clone)}
    }
    const openProgress=index>0?1:smooth(fraction/.62);
    card.style.setProperty('--folio-turn',`${(rtl()?165:-165)*openProgress}deg`);
    const pageTurn=index>0&&index<6?smooth((fraction-.04)/.86):0;
    card.style.setProperty('--page-turn',`${(rtl()?165:-165)*pageTurn}deg`);
    card.style.setProperty('--page-curl',`${Math.sin(fraction*Math.PI)*8}deg`);
    turner.classList.toggle('is-turning',active&&index<6&&fraction>.04&&fraction<.94);
    card.querySelector('.folio-cover').tabIndex=active&&openProgress<.05&&!isMobile()?0:-1;
    card.querySelectorAll('.folio-spread-leaf:not([hidden]) button').forEach(button=>button.tabIndex=active&&button.closest('.folio-spread-leaf')?.classList.contains('is-current')?0:-1);
  };
  const spreadReadout = (index, spread, progress=0) => {
    const entry=selected[index],last=spread===6&&progress>.86;
    $('#folioLivePosition',root).textContent=`${String(index+1).padStart(2,'0')} / 10`;
    $('#folioLiveTitle',root).textContent=entry.title||'Featured archive article';$('#folioLiveTitle',root).dir='auto';
    $('#folioLiveMeta',root).textContent=`${entryTopic(entry)} · ${entry.date||'Undated'}`;
    $('#folioSpreadLabel',root).textContent=`Spread ${spread+1} of 7${last?' · Scroll on for the next article':''}`;
    $('#folioSpreadDots',root).querySelectorAll('.folio-spread-dot').forEach((dot,dotIndex)=>dot.classList.toggle('is-filled',dotIndex<=spread));
  };
  const setSpread = (spread, fraction=0) => {
    state.spread=Math.max(0,Math.min(6,spread));
    const activeCard=field.querySelector(`.folio-card[data-folio-index="${state.active}"]`);
    if(activeCard)setCardSpread(activeCard,state.spread,fraction,true);
    spreadReadout(state.active,state.spread,fraction);
    return state.spread;
  };
  const setActive = (index, focus=false) => {
    const nextIndex=Math.max(0,Math.min(selected.length-1,index)),changed=nextIndex!==state.active;
    state.active=nextIndex;if(changed)state.spread=0;
    const detailPanel=$('#folioDetails',root);
    if(changed){detailPanel.classList.remove('is-updating');requestAnimationFrame(()=>detailPanel.classList.add('is-updating'));setTimeout(()=>detailPanel.classList.remove('is-updating'),240)}
    const entry=selected[state.active];
    field.querySelectorAll('.folio-card').forEach((card,cardIndex)=>{
      const active=cardIndex===state.active;card.classList.toggle('is-active',active);card.classList.toggle('is-open',active);card.setAttribute('aria-hidden',String(!active));card.tabIndex=active?0:-1;card.style.zIndex=String(active?20:10-Math.abs(cardIndex-state.active));
      card.querySelectorAll('.folio-spread-leaf').forEach((leaf,leafIndex)=>{leaf.hidden=!(active&&leafIndex===0);leaf.classList.toggle('is-current',active&&leafIndex===0);leaf.setAttribute('aria-hidden',String(!(active&&leafIndex===0)));leaf.querySelectorAll('button').forEach(button=>button.tabIndex=active&&leafIndex===0?0:-1)});
      const cover=card.querySelector('.folio-cover');cover.tabIndex=active&&!isMobile()&&!isReduced()?0:-1;
      const jump=root.querySelector(`.folio-jump[data-folio-index="${cardIndex}"]`);jump.setAttribute('aria-current',String(active));
      const tick=root.querySelector(`.folio-tick[data-folio-index="${cardIndex}"]`);tick.setAttribute('aria-current',String(active));
      const overview=root.querySelector(`.folio-overview-card[data-folio-index="${cardIndex}"]`);overview.setAttribute('aria-current',String(active));
    });
    $('#folioPosition',root).textContent=`${String(state.active+1).padStart(2,'0')} / 10`;
    $('#folioDetailsHeading',root).textContent=entry.title||'Featured archive article';$('#folioDetailsHeading',root).dir='auto';
    $('#folioDetailDate',root).textContent=entry.date||'Undated';$('#folioDetailTopic',root).textContent=entryTopic(entry);
    $('#folioDetailSummary',root).textContent=entry.summary||entry.description||'No summary supplied.';$('#folioDetailSummary',root).dir='auto';$('#folioDetailStatus',root).textContent=verificationLabel(entry);
    const save=$('#folioSaveButton',root),saved=getBookmarks().has(entry.id);save.textContent=saved?'★ Saved':'☆ Save';save.setAttribute('aria-pressed',String(saved));
    $('#folioPrevious',root).disabled=state.active===0;$('#folioNext',root).disabled=state.active===selected.length-1;
    const direction=rtl();$('#folioPrevious',root).textContent=direction?'→ Prev':'← Prev';$('#folioNext',root).textContent=direction?'Next ←':'Next →';
    const openFull=$('#folioReaderOpenFull',root);if(openFull)openFull.disabled=false;
    if(focus)root.querySelector(`.folio-jump[data-folio-index="${state.active}"]`)?.focus();
    setSpread(state.spread,0);
    if(state.readerOpen&&state.readerIndex===state.active)renderReaderSpread();
  };
  const updateRailVisibility = bounds => {
    const visible=bounds.bottom>0&&bounds.top<window.innerHeight&&!isMobile();
    $('#folioIndexRail',root).hidden=!visible;
  };
  const updateOverviewCard = index => {
    const button=root.querySelector(`.folio-overview-card[data-folio-index="${index}"]`);
    if(button)button.setAttribute('aria-current',String(index===state.active));
  };
  const jumpTo = (index, focus=false, spread=0) => {
    const next=Math.max(0,Math.min(selected.length-1,index));setActive(next,focus);
    const behavior=isReduced()?'auto':'smooth';
    if(isMobile()){field.querySelector(`.folio-card[data-folio-index="${next}"]`)?.scrollIntoView({behavior,block:'nearest',inline:'center'});setSpread(0,1)}
    else if(!isReduced()){
      const span=Math.max(1,runway.offsetHeight-window.innerHeight),position=(next+(Math.max(0,Math.min(6,spread))+.35)/7)/selected.length;
      window.scrollTo({top:runway.getBoundingClientRect().top+window.scrollY+span*position,behavior});
    }else setSpread(Math.max(0,Math.min(6,spread)),1);
  };
  const renderMotion = progress => {
    state.lastProgress=clamp(progress);
    const itemPosition=state.lastProgress*selected.length,active=Math.min(selected.length-1,Math.floor(itemPosition));
    const itemLocal=itemPosition-active,spreadValue=itemLocal*7,spreadIndex=Math.min(6,Math.floor(spreadValue)),spreadFraction=spreadIndex===6?Math.min(1,spreadValue-6):spreadValue-spreadIndex;
    if(active!==state.active)setActive(active);
    setSpread(spreadIndex,spreadFraction);
    const showIntro=state.lastProgress<.018&&!isMobile()&&!isReduced();
    $('#folioLiveLockup .folio-hero-lockup',root).hidden=!showIntro;
    $('#folioLiveLockup .folio-active-lockup',root).hidden=showIntro;
    field.querySelectorAll('.folio-card').forEach((card,index)=>{
      const local=itemPosition-index,fly=smooth((local+.2)/.85),exit=smooth((local-.82)/.24),side=(index%2?1:-1)*(rtl()?-1:1);
      const rx=(index%3-1)*8*(1-fly)+1.3*fly+side*2*exit,ry=side*12*(1-fly)-2.5*fly+side*16*exit,rz=side*4*(1-fly)+side*5*exit;
      const activeShift=Math.min(window.innerWidth*.1,$('#folioStage',root).clientWidth*.12),x=side*(27+(index%4)*6)*(1-fly)+(rtl()?-activeShift:activeShift)*fly+side*45*exit,y=((index%5)-2)*11*(1-fly)+15*exit,z=(-240-(index%5)*70)*(1-fly)+120*fly-280*exit;
      const scale=.64+.36*fly-.18*exit,opacity=Math.max(.16,.32+.68*fly-.76*exit),blur=(1-fly)*3.8+exit*2;
      card.style.setProperty('--folio-x',`${x}vw`);card.style.setProperty('--folio-y',`${y}vh`);card.style.setProperty('--folio-z',`${z}px`);card.style.setProperty('--folio-rx',`${rx}deg`);card.style.setProperty('--folio-ry',`${ry}deg`);card.style.setProperty('--folio-rz',`${rz}deg`);card.style.setProperty('--folio-scale',String(scale));card.style.setProperty('--folio-opacity',String(opacity));card.style.setProperty('--folio-blur',`${blur}px`);
      setCardSpread(card,spreadIndex,spreadFraction,index===active);
    });
  };
  const isStaticMode=()=>isMobile()||isReduced();
  function scheduleScroll(){
    if(state.scrollFrame)return;
    state.scrollFrame=requestAnimationFrame(()=>{
      state.scrollFrame=0;
      if(state.readerOpen||state.overviewOpen)return;
      if(isMobile()){
        const cards=[...field.querySelectorAll('.folio-card')],center=field.getBoundingClientRect().left+field.clientWidth/2;let nearest=state.active,min=Infinity;
        cards.forEach((card,index)=>{const rect=card.getBoundingClientRect(),distance=Math.abs(rect.left+rect.width/2-center);if(distance<min){min=distance;nearest=index}});
        if(nearest!==state.active)setActive(nearest);setSpread(0,1);field.querySelectorAll('.folio-card').forEach((card,index)=>{card.style.setProperty('--folio-open',index===state.active?'1':'0');card.style.setProperty('--folio-turn',index===state.active?(rtl()?'165deg':'-165deg'):'0deg')});
        updateRailVisibility(runway.getBoundingClientRect());return;
      }
      const bounds=runway.getBoundingClientRect();updateRailVisibility(bounds);
      if(isReduced()){setSpread(state.spread,1);return}
      const available=Math.max(1,runway.offsetHeight-window.innerHeight),target=clamp(-bounds.top/available),delta=target-state.easedProgress;
      state.easedProgress=Math.abs(delta)<.001?target:state.easedProgress+delta*.36;
      renderMotion(state.easedProgress);
      if(Math.abs(target-state.easedProgress)>.0015)scheduleScroll();
    });
  }
  const closeOverlay = (which, restore=true) => {
    const isReader=which==='reader',overlay=$(root,isReader?'#folioReaderOverlay':'#folioOverviewOverlay');
    overlay.hidden=true;if(isReader)state.readerOpen=false;else state.overviewOpen=false;
    root.classList.toggle('has-overlay',state.readerOpen||state.overviewOpen);
    if(!state.readerOpen&&!state.overviewOpen)document.body.style.overflow=state.bodyOverflow;
    const focus=state.returnFocus;state.returnFocus=null;if(restore&&focus?.isConnected)focus.focus();
  };
  const updateReaderMeta = () => {
    const entry=selected[state.readerIndex];
    $('#folioReaderCategory',root).textContent=`● ${entryTopic(entry)} · ${articleYear(entry)||'Undated'}`;
    $('#folioReaderTitle',root).textContent=entry.title||'Featured archive article';$('#folioReaderTitle',root).dir='auto';
    $('#folioReaderByline',root).textContent=`Archive entry · ${verificationLabel(entry)}`;
    $('#folioReaderSummary',root).textContent=entry.summary||entry.description||'No summary supplied.';
    $('#folioReaderSummary',root).dir='auto';$('#folioReaderTheme',root).textContent=entryTopic(entry);$('#folioReaderDate',root).textContent=entry.date||'Undated';$('#folioReaderStatus',root).textContent=verificationLabel(entry);
    $('#folioReaderLength',root).textContent=`${String(entry.body||entry.summary||'').trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words`;
    $('#folioReaderPrev',root).textContent=rtl()?'›':'‹';$('#folioReaderNext',root).textContent=rtl()?'‹':'›';
    const save=$('#folioReaderSave',root),saved=getBookmarks().has(entry.id);save.textContent=saved?'★ Saved':'☆ Save article';save.setAttribute('aria-pressed',String(saved));
  };
  function renderReaderSpread(){
    const entry=selected[state.readerIndex],index=Math.max(0,Math.min(6,state.readerSpread)),source=field.querySelector(`.folio-card[data-folio-index="${state.readerIndex}"] .folio-spread-leaf[data-spread-index="${index}"]`);
    const viewer=$('#folioReaderSpread',root);viewer.replaceChildren();
    if(source){const clone=source.cloneNode(true);clone.className='folio-spread-leaf folio-reader-spread-leaf';clone.hidden=false;clone.removeAttribute('aria-hidden');clone.querySelectorAll('button').forEach(button=>{button.disabled=false;button.tabIndex=0});viewer.append(clone)}
    const curl=make('div','folio-reader-curl');curl.setAttribute('aria-hidden','true');viewer.append(curl);
    $('#folioReaderPageLabel',root).textContent=`Spread ${index+1} of 7${index===6?' · Source notes & colophon':''}`;
    $('#folioReaderPrev',root).disabled=index===0;$('#folioReaderNext',root).disabled=index===6;
    $('#folioReaderOpenFull',root).dataset.entryIndex=String(state.readerIndex);
    updateReaderMeta();
  }
  const turnReaderSpread = delta => {const next=state.readerSpread+delta;if(next<0||next>6)return;state.readerSpread=next;renderReaderSpread()};
  const turnStageSpread = delta => {const next=state.spread+delta;if(next>=0&&next<=6){setSpread(next,1);return}jumpTo(state.active+delta)};
  const openReaderOverlay = (index=state.active,spread=state.spread) => {
    const focused=document.activeElement,activeCard=field.querySelector(`.folio-card[data-folio-index="${index}"]`);
    state.returnFocus=focused===document.body||focused===$('#folioCursorPill',root)||focused.closest?.('.folio-card')?activeCard:focused;
    state.bodyOverflow=document.body.style.overflow;state.readerIndex=index;state.readerSpread=Math.max(0,Math.min(6,spread));state.readerOpen=true;state.overviewOpen=false;
    $('#folioOverviewOverlay',root).hidden=true;$('#folioReaderOverlay',root).hidden=false;root.classList.add('has-overlay');document.body.style.overflow='hidden';$('#folioCursorPill',root).hidden=true;renderReaderSpread();$('#folioReaderOverlay .folio-overlay-close',root).focus();
  };
  const openOverview = () => {state.returnFocus=document.activeElement;state.bodyOverflow=document.body.style.overflow;state.overviewOpen=true;state.readerOpen=false;$('#folioOverviewOverlay',root).hidden=false;root.classList.add('has-overlay');document.body.style.overflow='hidden';$('#folioOverviewOverlay .folio-overlay-close',root).focus()};
  const focusable = dialog => [...dialog.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(node=>node.offsetParent!==null);
  const overlayKeydown = event => {
    if(!state.readerOpen&&!state.overviewOpen)return;
    if(event.key==='Escape'){event.preventDefault();closeOverlay(state.readerOpen?'reader':'overview');return}
    if(state.readerOpen&&['ArrowLeft','ArrowRight'].includes(event.key)&&!event.target.closest('button,input,textarea,select')){event.preventDefault();const direction=(event.key==='ArrowRight')!==rtl()?1:-1;turnReaderSpread(direction);return}
    if(event.key==='Tab'){
      const overlay=state.readerOpen?$('#folioReaderOverlay',root):$('#folioOverviewOverlay',root),items=focusable(overlay.querySelector('[role="dialog"]'));
      if(!items.length)return;const first=items[0],last=items.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
    }
  };
  const closeOnBackdrop = event => {if(event.target.classList.contains('folio-overlay'))closeOverlay(state.readerOpen?'reader':'overview')};
  const onJump = event => {const index=event.detail.index;if(index===state.active&&event.detail.openIfActive)openReaderOverlay(index,state.spread);else jumpTo(index)};
  const onStagePointerMove = event => {
    if(event.pointerType==='touch'||isMobile()||state.readerOpen)return;
    const pill=$('#folioCursorPill',root),rect=$('#folioStage',root).getBoundingClientRect();
    pill.textContent=`Read ${selected[state.active].title} ↗`;pill.style.left=`${Math.max(12,Math.min(rect.width-220,event.clientX-rect.left+16))}px`;pill.style.top=`${Math.max(12,Math.min(rect.height-54,event.clientY-rect.top+16))}px`;pill.hidden=false;
  };
  field.addEventListener('folio:jump',onJump);
  root.querySelectorAll('.folio-jump,.folio-tick,.folio-overview-card').forEach(button=>button.addEventListener('click',()=>{const index=Number(button.dataset.folioIndex);if(button.classList.contains('folio-overview-card'))closeOverlay('overview',false);jumpTo(index)}));
  $('#folioPrevious',root).addEventListener('click',()=>{if(isStaticMode())turnStageSpread(-1);else jumpTo(state.active-1)});
  $('#folioNext',root).addEventListener('click',()=>{if(isStaticMode())turnStageSpread(1);else jumpTo(state.active+1)});
  field.addEventListener('click',event=>{
    const card=event.target.closest('.folio-card');if(!card)return;const index=Number(card.dataset.folioIndex),action=event.target.closest('[data-folio-action]')?.dataset.folioAction;
    if(action==='read'){onRead(selected[index],selected);return}
    if(action==='citation'){onCopyCitation?.(selected[index]);return}
    if(action==='suggest'){onSuggestEdit?.(selected[index]);return}
    if(action==='open'){if(index===state.active)openReaderOverlay(index,state.spread);else jumpTo(index);return}
  });
  field.addEventListener('click',event=>{const card=event.target.closest('.folio-card');if(card&&!event.target.closest('button')){const index=Number(card.dataset.folioIndex);if(index===state.active)openReaderOverlay(index,state.spread);else jumpTo(index)}});
  field.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;const direction=(event.key==='ArrowRight')!==rtl()?1:-1;event.preventDefault();
    if(isStaticMode())turnStageSpread(direction);else jumpTo(state.active+direction);
  });
  root.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight'].includes(event.key)||event.target.closest('input,textarea,select'))return;const direction=(event.key==='ArrowRight')!==rtl()?1:-1;if(event.target.closest('.folio-navigation,.folio-details')){event.preventDefault();if(isStaticMode())turnStageSpread(direction);else jumpTo(state.active+direction)}});
  $('#folioReadButton',root).addEventListener('click',()=>onRead(selected[state.active],selected));
  $('#folioSaveButton',root).addEventListener('click',async()=>{if(state.busy)return;state.busy=true;const button=$('#folioSaveButton',root);button.disabled=true;try{await onSave(selected[state.active])}finally{state.busy=false;button.disabled=false;setActive(state.active);if(state.readerOpen)renderReaderSpread()}});
  $('#folioTimelineButton',root).addEventListener('click',()=>onTimeline(selected[state.active]));
  $('#folioThemeToggle',root).addEventListener('click',()=>onThemeToggle?.());
  $('#folioOverviewButton',root).addEventListener('click',openOverview);
  $('#folioAccountButton',root).addEventListener('click',()=>{closeOverlay(state.overviewOpen?'overview':'reader',false);onOpenAccount?.()});
  root.querySelectorAll('[data-close-folio-overlay]').forEach(button=>button.addEventListener('click',()=>closeOverlay(state.readerOpen?'reader':'overview')));
  $('#folioOverviewOverlay',root).addEventListener('click',closeOnBackdrop);$('#folioReaderOverlay',root).addEventListener('click',closeOnBackdrop);
  $('#folioReaderPrev',root).addEventListener('click',()=>turnReaderSpread(-1));$('#folioReaderNext',root).addEventListener('click',()=>turnReaderSpread(1));
  $('#folioReaderSpread',root).addEventListener('click',event=>{
    if(state.dragTurned){state.dragTurned=false;return}
    const action=event.target.closest('[data-folio-action]')?.dataset.folioAction;
    if(action==='read'){const entry=selected[state.readerIndex];closeOverlay('reader',false);$('#folioReadButton',root).focus();onRead(entry,selected);return}
    if(action==='citation'){onCopyCitation?.(selected[state.readerIndex]);return}
    if(action==='suggest'){closeOverlay('reader',false);onSuggestEdit?.(selected[state.readerIndex]);return}
    const page=event.target.closest('.folio-page');if(page){const left=page.classList.contains('folio-page-left');turnReaderSpread(left!==rtl()?-1:1);}
  });
  $('#folioReaderSpread',root).addEventListener('pointerdown',event=>{if(event.target.closest('button'))return;state.drag={x:event.clientX,index:event.clientX<event.currentTarget.getBoundingClientRect().left+event.currentTarget.clientWidth/2?-1:1};event.currentTarget.setPointerCapture?.(event.pointerId)});
  $('#folioReaderSpread',root).addEventListener('pointermove',event=>{if(!state.drag)return;const dx=event.clientX-state.drag.x,angle=Math.max(-48,Math.min(48,dx*.22));event.currentTarget.style.setProperty('--reader-curl-angle',`${angle}deg`);event.currentTarget.classList.toggle('is-dragging',Math.abs(dx)>4)});
  $('#folioReaderSpread',root).addEventListener('pointerup',event=>{if(!state.drag)return;const dx=event.clientX-state.drag.x;if(Math.abs(dx)>48){turnReaderSpread((dx<0?1:-1)*(rtl()?-1:1));state.dragTurned=true;setTimeout(()=>{state.dragTurned=false},180)}state.drag=null;event.currentTarget.classList.remove('is-dragging');event.currentTarget.style.removeProperty('--reader-curl-angle')});
  $('#folioReaderSave',root).addEventListener('click',async()=>{const button=$('#folioReaderSave',root);button.disabled=true;await onSave(selected[state.readerIndex]);button.disabled=false;updateReaderMeta()});
  $('#folioReaderOpenFull',root).addEventListener('click',()=>{const entry=selected[state.readerIndex];closeOverlay('reader',false);$('#folioReadButton',root).focus();onRead(entry,selected)});
  $('#folioReaderNextArticle',root).addEventListener('click',()=>{const next=(state.readerIndex+1)%selected.length;closeOverlay('reader',false);jumpTo(next);openReaderOverlay(next,0)});
  $('#folioReaderCopyCitation',root).addEventListener('click',()=>onCopyCitation?.(selected[state.readerIndex]));
  $('#folioReaderSuggestEdit',root).addEventListener('click',()=>{const entry=selected[state.readerIndex];closeOverlay('reader',false);onSuggestEdit?.(entry)});
  $('#folioCursorPill',root).addEventListener('click',()=>openReaderOverlay(state.active,state.spread));
  $('#folioStage',root).addEventListener('pointermove',onStagePointerMove);$('#folioStage',root).addEventListener('pointerleave',()=>$('#folioCursorPill',root).hidden=true);
  const onScroll=()=>scheduleScroll(),onMediaChange=()=>{state.static=isReduced();runway.classList.toggle('is-static',state.static);root.classList.toggle('is-static',state.static);scheduleScroll()};
  window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',onMediaChange,{passive:true});field.addEventListener('scroll',scheduleScroll,{passive:true});document.addEventListener('keydown',overlayKeydown);
  const observer=new MutationObserver(()=>{themeIcon();setActive(state.active);scheduleScroll()});observer.observe(document.documentElement,{attributes:true,attributeFilter:['dir','lang','data-theme']});
  themeIcon();state.static=isReduced();runway.classList.toggle('is-static',state.static);root.classList.toggle('is-static',state.static);setActive(0);setSpread(0,state.static?1:0);renderMotion(0);
  return {
    refresh(){setActive(state.active);if(state.readerOpen)renderReaderSpread();scheduleScroll()},
    refreshMotion:onMediaChange,
    destroy(){window.removeEventListener('scroll',onScroll);window.removeEventListener('resize',onMediaChange);field.removeEventListener('folio:jump',onJump);document.removeEventListener('keydown',overlayKeydown);observer.disconnect();if(state.scrollFrame)cancelAnimationFrame(state.scrollFrame)},
  };
}
