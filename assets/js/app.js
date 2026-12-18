import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
const supabase = supabaseConfigured ? createClient(supabaseUrl, supabaseAnonKey) : null;

async function loadArchiveData(){
  const status=document.querySelector('#resultCount');
  try{
    const manifestResponse=await fetch('./data/manifest.json');
    if(!manifestResponse.ok)throw new Error(`Could not load archive manifest (${manifestResponse.status})`);
    const manifest=await manifestResponse.json();
    if(!Array.isArray(manifest.files)||!Number.isInteger(manifest.total))throw new Error('Archive manifest is invalid');
    const groups=await Promise.all(manifest.files.map(async file=>{
      const response=await fetch(`./data/${file.path}`);
      if(!response.ok)throw new Error(`Could not load ${file.path} (${response.status})`);
      const records=await response.json();
      if(!Array.isArray(records)||records.length!==file.count)throw new Error(`Archive count mismatch in ${file.path}`);
      return records;
    }));
    const records=groups.flat();
    if(records.length!==manifest.total)throw new Error('Archive total does not match its manifest');
    return records;
  }catch(error){
    if(status)status.textContent='Archive data could not be loaded. Run this site through a local web server, then refresh.';
    console.error('Archive loading failed:',error);
    throw error;
  }
}

async function startArchiveApp(){
const EVENTS = await loadArchiveData();
const YEAR_LIST = [...new Set(EVENTS.flatMap(yearsOf))].sort((a,b)=>a-b);
const normalizeSearchText=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const EVENT_SEARCH_INDEX=new Map(EVENTS.map(e=>{const title=normalizeSearchText(e.title),author=normalizeSearchText([e.author,e.authors,e.creator,e.people].flat(Infinity).join(' ')),subject=normalizeSearchText([e.subject,e.subjects,e.tags,e.keywords,e.category,e.eraLabel,e.era,e.date,e.location,e.place].flat(Infinity).join(' ')),description=normalizeSearchText([e.description,e.summary,e.body,e.impact].join(' '));return[e.id,{title,author,subject,description,all:[title,author,subject,description].join(' ')}]}));
const storage={get(k,f){try{return JSON.parse(localStorage.getItem('ssarchive:'+k))??f}catch{return f}},set(k,v){try{localStorage.setItem('ssarchive:'+k,JSON.stringify(v))}catch{toast('Browser storage is unavailable')}}};
const localBookmarks=new Set(storage.get('bookmarks',[]));
let bookmarks=new Set(localBookmarks), activeTab='home', selectedYear=2012, query='';
let supabaseUser=null, accountDisplayName='', loadedUserId=undefined, passwordRecovery=false;
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2200)}
function changeTab(t){activeTab=t;document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id==='panel-'+t));document.querySelectorAll('.nav button').forEach(b=>{const active=b.dataset.tab===t;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});$('#nav').classList.remove('open');$('#menuBtn').setAttribute('aria-expanded','false');window.scrollTo({top:0,behavior:'smooth'});if(t==='articles'){$('#collectionShelf').hidden=false;$('#collectionView').hidden=true;collectionViewMode='folder';$('#articleSearch').value='';$('#topicSelect').value='all';$('#yearSelect').value='all';$('#sortSelect').value='relevance';bookmarksOnly=false;renderArticles()}}
function yearsOf(e){const ys=(String(e.date||'').match(/(?:18|19|20)\d{2}/g)||[]).map(Number);if(!ys.length)return[];const first=Math.min(...ys),last=Math.max(...ys);return last-first<=80?Array.from({length:last-first+1},(_,i)=>first+i):[...new Set(ys)].sort((a,b)=>a-b)}
function searchable(e){return EVENT_SEARCH_INDEX.get(e.id)?.all||''}
function topicMatch(e,t){if(t==='all')return true;const s=searchable(e);const terms={assassination:['assassin','assassination','murder','killed','politician','journalist','activist'],corruption:['corruption','scam','fraud','embezzlement','audit','accountability','dura'],conflict:['war','conflict','peace','civil','military','armed','agreement'],culture:['culture','tribe','ethnic','language','community','kingdom','tradition'],politics:['president','minister','governor','politic','leadership','government'],women:['women','woman','girl','youth','children','heroin']};return terms[t].some(x=>s.includes(x))}
function score(e,q){if(!q)return 0;const idx=EVENT_SEARCH_INDEX.get(e.id);if(!idx)return 0;const terms=normalizeSearchText(q).trim().split(/\s+/).filter(Boolean);if(!terms.length||terms.some(t=>!idx.all.includes(t)))return 0;let n=0;for(const t of terms){n+=idx.title.includes(t)?12:0;n+=idx.author.includes(t)?8:0;n+=idx.subject.includes(t)?5:0;n+=idx.description.includes(t)?1:0}if(idx.title.includes(normalizeSearchText(q).trim()))n+=8;return n}
function filtered(){const q=$('#articleSearch')?.value.trim()||'', topic=$('#topicSelect')?.value||'all', yr=$('#yearSelect')?.value||'all', sort=$('#sortSelect')?.value||'relevance';let arr=EVENTS.filter(e=>(!bookmarksOnly||bookmarks.has(e.id))&&(!q||score(e,q)>0)&&topicMatch(e,topic)&&(yr==='all'||yearsOf(e).includes(+yr))); if(sort==='newest')arr.sort((a,b)=>(yearsOf(b)[0]||0)-(yearsOf(a)[0]||0));else if(sort==='oldest')arr.sort((a,b)=>(yearsOf(a)[0]||9999)-(yearsOf(b)[0]||9999));else if(sort==='az')arr.sort((a,b)=>a.title.localeCompare(b.title));else if(sort==='saved')arr.sort((a,b)=>Number(bookmarks.has(b.id))-Number(bookmarks.has(a.id)));else arr.sort((a,b)=>score(b,q)-score(a,q)||(yearsOf(b)[0]||0)-(yearsOf(a)[0]||0));return arr}
let bookmarksOnly=false, collectionViewMode='folder';
const commonsThumbnailCache=new Map();
async function findCommonsThumbnail(entry){if(commonsThumbnailCache.has(entry.id))return commonsThumbnailCache.get(entry.id);const request=(async()=>{try{const terms=`${entry.title} ${entry.location||entry.place||''}`.slice(0,180);const url='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent('filetype:bitmap '+terms)+'&gsrnamespace=6&gsrlimit=1&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&format=json&origin=*';const response=await fetch(url);if(!response.ok)throw Error();const json=await response.json(),page=Object.values(json.query?.pages||{})[0],info=page?.imageinfo?.[0];return info?.thumburl?{url:info.thumburl,title:page.title.replace(/^File:/,'')}:null}catch{return null}})();commonsThumbnailCache.set(entry.id,request);return request}
async function loadCardThumbnail(entry,media){if(media.dataset.thumbnailRequested)return;media.dataset.thumbnailRequested='true';const info=await findCommonsThumbnail(entry);if(!info||!media.isConnected)return;const image=document.createElement('img');image.src=info.url;image.alt=`${info.title} — Wikimedia Commons search result; verify the match`;image.loading='lazy';media.prepend(image);media.classList.add('has-photo')}
const articleCardObserver='IntersectionObserver'in window?new IntersectionObserver(entries=>entries.forEach(item=>{if(item.isIntersecting){articleCardObserver.unobserve(item.target);void loadCardThumbnail(item.target.__archiveEntry,item.target)}}),{rootMargin:'180px'}):null;
function legacyCard(e){const el=document.createElement('article');el.className='article-card';const saved=bookmarks.has(e.id);el.innerHTML=`<div class="card-top"><span class="tag">${esc(e.eraLabel||e.era||'Historical record')}</span><button class="bookmark" type="button" aria-pressed="${saved}" title="${saved?uiText('Remove saved article'):uiText('Save article')}" aria-label="${saved?uiText('Remove'):uiText('Save')} ${esc(e.title)}">${saved?'★':'☆'}</button></div><h3><button class="card-title" type="button">${esc(e.title)}</button></h3><p>${esc(e.summary||'Open this archive entry for the full text.')}</p><div class="card-meta"><span>${esc(e.date||'Date not specified')}</span><span>${e.sources?.length?`${e.sources.length} sources`:'Citation review pending'} · ${esc(e.location||e.place||'South Sudan')}</span></div><button class="card-open-hint" type="button" aria-label="Read ${esc(e.title)}">${uiText('Read entry')} <span aria-hidden="true">↗</span></button>`;el.querySelector('.card-title').dir='auto';el.querySelector('p').dir='auto';el.querySelector('.bookmark').addEventListener('click',()=>toggleBookmark(e));el.querySelectorAll('.card-title,.card-open-hint').forEach(button=>button.addEventListener('click',()=>openArticle(e)));return el}
function card(e){const el=document.createElement('article');el.className='article-card editorial-article-card';const media=document.createElement('div');media.className='article-card-media';media.setAttribute('role','img');media.setAttribute('aria-label',`${e.title} image preview; Wikimedia Commons result, verify match`);media.__archiveEntry=e;media.innerHTML=`<span class="article-card-cover-label">${esc(e.eraLabel||e.era||'Archive feature')} · ${esc(e.date||'Undated')}</span><span class="article-card-image-note">${uiText('IMAGE PREVIEW · VERIFY MATCH')}</span>`;const saved=bookmarks.has(e.id);el.innerHTML=`<div class="article-card-content"><div class="card-top"><span class="tag">${esc(e.eraLabel||e.era||'Historical record')}</span><button class="bookmark" type="button" aria-pressed="${saved}" title="${saved?uiText('Remove saved article'):uiText('Save article')}" aria-label="${saved?uiText('Remove'):uiText('Save')} ${esc(e.title)}">${saved?'★':'☆'}</button></div><h3><button class="card-title" type="button">${esc(e.title)}</button></h3><p>${esc(e.summary||'Open this archive entry for the full text.')}</p><div class="card-meta"><span>${esc(e.date||'Date not specified')}</span><span>${e.sources?.length?`${e.sources.length} sources`:'Citation review pending'} · ${esc(e.location||e.place||'South Sudan')}</span></div><div class="article-card-actions"><button class="card-open-hint" type="button" aria-label="Read ${esc(e.title)}">${uiText('Read feature')} <span aria-hidden="true">↗</span></button><button class="bookmark article-card-save" type="button" aria-pressed="${saved}" aria-label="${saved?uiText('Remove'):uiText('Save')} ${esc(e.title)}" title="${saved?uiText('Remove saved article'):uiText('Save article')}">${saved?'★':'☆'}</button></div></div>`;el.prepend(media);el.querySelector('.card-title').dir='auto';el.querySelector('p').dir='auto';if(articleCardObserver)articleCardObserver.observe(media);else void loadCardThumbnail(e,media);el.querySelectorAll('.bookmark').forEach(button=>button.addEventListener('click',()=>toggleBookmark(e)));el.querySelectorAll('.card-title,.card-open-hint').forEach(button=>button.addEventListener('click',()=>openArticle(e)));return el}
function paintCards(node,arr,limit=90){node.replaceChildren();node.dataset.total=String(arr.length);if(!arr.length){const empty=document.createElement('div');empty.className='empty';empty.setAttribute('role','status');empty.textContent=node.id==='articleCards'?'No articles match those terms and filters. Try fewer words, broaden the filters, or clear them.':'No entries are available for this selection.';if(node.id==='articleCards'){const clear=document.createElement('button');clear.type='button';clear.className='button';clear.textContent='Clear search & filters';clear.addEventListener('click',()=>$('#clearFilters').click());empty.append(document.createElement('br'),clear)}node.append(empty);return}arr.slice(0,limit).forEach(e=>node.append(node.id==='articleCards'?card(e):legacyCard(e)));if(arr.length>limit){const wrap=document.createElement('div');wrap.className='load-more-wrap';const more=document.createElement('button');more.type='button';more.className='load-more';more.textContent=`Load next ${Math.min(90,arr.length-limit)} entries · ${arr.length-limit} remaining`;more.setAttribute('aria-label',`Load more archive entries; ${arr.length-limit} remaining`);more.addEventListener('click',()=>{more.remove();paintCards(node,arr,Math.min(limit+90,arr.length));node.querySelector('.load-more')?.focus()});wrap.append(more);node.append(wrap)}}
let collectionCatalog=null;
function newestArchiveFirst(a,b){return(yearsOf(b).at(-1)||0)-(yearsOf(a).at(-1)||0)||String(b.date||'').localeCompare(String(a.date||''))||String(a.title||'').localeCompare(String(b.title||''))}
function renderFolderFiles(folder,entries){let stack=folder.querySelector('.folder-files');if(!stack){stack=document.createElement('span');stack.className='folder-files';stack.setAttribute('aria-hidden','true');folder.querySelector('.folder-visual').insertBefore(stack,folder.querySelector('.folder-face'))}stack.replaceChildren();const files=entries.slice(0,2);if(!files.length){files.push({title:'Your reading shelf',date:'Save an article to add it here'},{title:'Archive articles',date:'Open a theme folder to browse'})}files.forEach((entry,index)=>{const file=document.createElement('span');file.className=`folder-file folder-file-${index===0?'primary':'secondary'}`;const type=document.createElement('span');type.className='folder-file-type';type.textContent=index===0?'ARCHIVE ARTICLE':'RELATED STORY';const title=document.createElement('span');title.className='folder-file-title';title.textContent=entry.title||'Archive article';const meta=document.createElement('span');meta.className='folder-file-meta';meta.textContent=entry.date||entry.eraLabel||'Historical archive';file.append(type,title,meta);stack.append(file)})}
function updateCollectionFolders(){const folders=[...document.querySelectorAll('[data-topic-folder]')];if(!collectionCatalog)collectionCatalog=new Map(folders.map(folder=>{const topic=folder.dataset.topicFolder,entries=EVENTS.filter(event=>topicMatch(event,topic)).sort(newestArchiveFirst);return[topic,{count:entries.length,previews:entries.slice(0,2)}]}));const selected=$('#topicSelect').value;folders.forEach(folder=>{const topic=folder.dataset.topicFolder,collection=collectionCatalog.get(topic);folder.querySelector('[data-folder-count]').textContent=`${collection.count.toLocaleString()} articles`;folder.setAttribute('aria-pressed',String(selected===topic&&!bookmarksOnly));renderFolderFiles(folder,collection.previews)});const savedFolder=$('[data-saved-folder]'),savedEntries=EVENTS.filter(event=>bookmarks.has(event.id)).sort(newestArchiveFirst);savedFolder.querySelector('[data-saved-folder-count]').textContent=`${bookmarks.size.toLocaleString()} articles`;savedFolder.setAttribute('aria-pressed',String(bookmarksOnly&&selected==='all'));renderFolderFiles(savedFolder,savedEntries)}
function showCollectionContents(mode='folder'){collectionViewMode=mode;$('#collectionShelf').hidden=true;$('#collectionView').hidden=false}
function openTopicFolder(topic){const saved=topic==='saved';$('#topicSelect').value=saved?'all':topic;$('#articleSearch').value='';$('#yearSelect').value='all';$('#sortSelect').value='relevance';bookmarksOnly=saved;showCollectionContents(saved?'saved':'folder');renderArticles();$('#searchToolbar').scrollIntoView({behavior:'smooth',block:'start'})}
function backToFolderShelf(){ $('#articleSearch').value='';$('#topicSelect').value='all';$('#yearSelect').value='all';$('#sortSelect').value='relevance';bookmarksOnly=false;collectionViewMode='folder';$('#collectionView').hidden=true;$('#collectionShelf').hidden=false;renderArticles();$('#collectionShelfTitle').focus()}
function updateCollectionTitle(){const topic=$('#topicSelect');$('#activeCollectionLabel').textContent=bookmarksOnly?'Saved articles':topic.value!=='all'?topic.selectedOptions[0].textContent:$('#articleSearch').value.trim()?'Search results':'All articles'}
function renderArticles(){const arr=filtered();$('#resultCount').textContent=bookmarksOnly?`Showing ${arr.length.toLocaleString()} saved articles · ${bookmarks.size} saved`:`${arr.length.toLocaleString()} matching entries · ${bookmarks.size} saved`;paintCards($('#articleCards'),arr);$('#savedCount').textContent=bookmarks.size;$('#articleSavedCount').textContent=bookmarks.size;$('#showSavedBtn').setAttribute('aria-pressed',String(bookmarksOnly));$('#savedBtn').setAttribute('aria-pressed',String(bookmarksOnly));updateFilterToggle();updateCollectionFolders();updateCollectionTitle()}
function updateFilterToggle(){
 const active=Number($('#sortSelect').value!=='relevance')+Number($('#topicSelect').value!=='all')+Number($('#yearSelect').value!=='all');
 const badge=$('#activeFilterCount'),button=$('#filterToggle');badge.textContent=String(active);badge.hidden=active===0;button.setAttribute('aria-label',active?`Open search filters, ${active} active`:'Open search filters');
}
function setFilterPopover(open,restoreFocus=false){
 const panel=$('#filterPopover'),button=$('#filterToggle'),next=typeof open==='boolean'?open:panel.hidden===false?false:true;
 panel.hidden=!next;button.setAttribute('aria-expanded',String(next));
 if(next){button.setAttribute('aria-label','Close search filters');$('#sortSelect').focus()}
 else{document.querySelectorAll('.glass-select.open').forEach(wrapper=>wrapper.__close?.(false));updateFilterToggle();if(restoreFocus)button.focus()}
}
async function toggleBookmark(e){
 const wasSaved=bookmarks.has(e.id);
 wasSaved?bookmarks.delete(e.id):bookmarks.add(e.id);
 if(!supabaseUser){
  localBookmarks.clear();bookmarks.forEach(id=>localBookmarks.add(id));
  storage.set('bookmarks',[...localBookmarks]);
 }else{
  try{
   const result=wasSaved
    ?await supabase.from('saved_articles').delete().eq('user_id',supabaseUser.id).eq('article_id',e.id)
    :await supabase.from('saved_articles').insert({user_id:supabaseUser.id,article_id:e.id});
   if(result.error)throw result.error;
  }catch(error){wasSaved?bookmarks.add(e.id):bookmarks.delete(e.id);toast(`Could not sync saved article: ${error.message}`)}
 }
 $('#savedCount').textContent=bookmarks.size;renderArticles();renderHomeResults($('#homeSearch').value);renderHomeFeatured();renderAccountCenter()
}
let activeArticle=null;
function openArticle(e){activeArticle=e;$('#readerCategory').textContent=e.eraLabel||e.era||'ARCHIVE ARTICLE';$('#readerSaveBtn').textContent=`${bookmarks.has(e.id)?'★ '+uiText('Saved'):'☆ '+uiText('Save article')}`;$('#editSuggestionForm').hidden=true;$('#editSuggestionText').value='';$('#editSuggestionReason').value='';$('#editSuggestionStatus').textContent='';$('#articleOptionsMenu').hidden=true;$('#articleOptionsToggle').setAttribute('aria-expanded','false');$('#modalMeta').textContent=`${e.date||'Undated'} · ${e.location||e.place||'South Sudan'} · ${e.people||'Archive entry'}`;$('#modalTitle').textContent=e.title;$('#modalTitle').dir='auto';$('#visualTitle').textContent=e.title;$('#modalBody').dir='auto';const raw=e.body||e.summary||'No extended text supplied.';let safeBody=esc(raw);if(e.citationStatus==='research-draft'&&e.sources?.length)safeBody=safeBody.replace(/\[(\d+)\]/g,(m,n)=>Number(n)<=e.sources.length?`<a class="inline-cite" href="#source-${n}" aria-label="Go to source ${n}">[${n}]</a>`:m);$('#modalBody').innerHTML=safeBody;const sourceBox=$('#articleSources');sourceBox.replaceChildren();if(e.sources?.length){sourceBox.style.display='block';const h=document.createElement('strong');h.textContent=`Sources & citations (${e.sources.length})`;sourceBox.append(h);const ol=document.createElement('ol');ol.style.cssText='margin:10px 0 0;padding-left:21px';e.sources.forEach((s,i)=>{const li=document.createElement('li');li.id=`source-${i+1}`;li.style.cssText='margin:8px 0;line-height:1.5;scroll-margin-top:90px';const a=document.createElement('a');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=`[${i+1}] ${s.title}`;li.append(a);ol.append(li)});sourceBox.append(ol);$('#citationStatus').textContent=e.citationStatus==='research-draft'?'Citation markers in this research draft link to the sources below. Editorial review is still required.':'Selected sources are attached to this legacy entry, but its full text has not been checked sentence by sentence.'}else{sourceBox.style.display='none';$('#citationStatus').textContent='No structured citations are attached to this legacy entry yet. Do not treat it as independently verified.'}$('#imageCredit').textContent='Searching Wikimedia Commons for a related image…';$('#imageSourceLink').replaceChildren();if(!$('#articleModal').classList.contains('open'))modalReturnFocus=document.activeElement;$('#articleModal').classList.add('open');document.body.style.overflow='hidden';$('#modalClose').focus();loadCommonsImage(e)}
let modalReturnFocus=null;function closeModal(){const wasOpen=$('#articleModal').classList.contains('open');$('#articleModal').classList.remove('open');document.body.style.overflow='';if(wasOpen&&modalReturnFocus?.isConnected)modalReturnFocus.focus();modalReturnFocus=null}
async function loadCommonsImage(e){const visual=$('#articleVisual');visual.querySelector('img')?.remove();try{const terms=`${e.title} ${e.location||e.place||''}`.slice(0,180);const url='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent('filetype:bitmap '+terms)+'&gsrnamespace=6&gsrlimit=1&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1200&format=json&origin=*';const r=await fetch(url);if(!r.ok)throw Error();const j=await r.json(),page=Object.values(j.query?.pages||{})[0],info=page?.imageinfo?.[0];if(!info?.thumburl)throw Error();const img=document.createElement('img');img.src=info.thumburl;img.alt=page.title.replace(/^File:/,'')+' (Wikimedia Commons search result)';img.loading='lazy';visual.prepend(img);const meta=info.extmetadata||{},author=(meta.Artist?.value||'').replace(/<[^>]*>/g,'').slice(0,180),lic=meta.LicenseShortName?.value||'License not identified';$('#imageCredit').textContent=`Wikimedia Commons result · ${lic}${author?' · '+author:''} — verify match and license before use`;const a=document.createElement('a');a.href=info.descriptionurl;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open original file and license ↗';$('#imageSourceLink').append(a)}catch{$('#imageCredit').textContent='No image found or image service unavailable. Article text remains available.'}}
function renderHomeResults(q){const node=$('#homeResults');node.replaceChildren();if(!q.trim())return;const arr=EVENTS.map(e=>({e,s:score(e,q)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,3);if(!arr.length){node.innerHTML='<div class="empty">No quick matches yet. Try a person, place, community or topic.</div>';return}arr.forEach(({e})=>{const b=document.createElement('button');b.className='mini-result';b.innerHTML=`<span>${esc(e.date||'Archive record')}</span><strong>${esc(e.title)}</strong>`;b.addEventListener('click',()=>openArticle(e));node.append(b)})}
let homeFeaturedEntries=null;
function renderHomeFeatured(){const node=$('#homeFeatured');if(!node)return;if(!homeFeaturedEntries){const used=new Set();homeFeaturedEntries=[];for(const topic of ['assassination','corruption','conflict','culture','politics','women']){const entry=EVENTS.filter(event=>!used.has(event.id)&&topicMatch(event,topic)).sort((a,b)=>(yearsOf(b).at(-1)||0)-(yearsOf(a).at(-1)||0)||String(b.date||'').localeCompare(String(a.date||''))||String(a.title).localeCompare(String(b.title)))[0];if(entry){used.add(entry.id);homeFeaturedEntries.push(entry)}}}node.replaceChildren(...homeFeaturedEntries.map(entry=>legacyCard(entry)))}
function buildYears(){const sel=$('#yearSelect');YEAR_LIST.forEach(y=>sel.add(new Option(String(y),String(y))));const bar=$('#yearBar');[2011,...YEAR_LIST.filter(y=>y>=2012&&y<=2026)].forEach(y=>{const b=document.createElement('button');b.className='year-btn'+(y===selectedYear?' active':'');b.textContent=y;b.setAttribute('role','tab');b.setAttribute('aria-selected',String(y===selectedYear));b.addEventListener('click',()=>{selectedYear=y;renderTimeline()});bar.append(b)})}
function renderTimeline(){document.querySelectorAll('.year-btn').forEach(b=>{b.classList.toggle('active',+b.textContent===selectedYear);b.setAttribute('aria-selected',String(+b.textContent===selectedYear))});const arr=EVENTS.filter(e=>yearsOf(e).includes(selectedYear)).sort((a,b)=>String(a.date).localeCompare(String(b.date)));$('#selectedYear').textContent=selectedYear;$('#yearCount').textContent=`${arr.length} dated archive entr${arr.length===1?'y':'ies'}`;paintCards($('#yearCards'),arr)}
function setProfile(){
 const localProfile=storage.get('profile',null);
 const name=supabaseUser?(accountDisplayName||supabaseUser.email||'Account'):(localProfile?.name||'Local profile');
 $('#profileBtn').setAttribute('aria-label',supabaseUser?`Open account center for ${name}`:'Open account center');
 refreshAccountDialog();
}
function refreshAccountDialog(){
 const fields=$('#authFields'), actions=$('#authActions');
 if(!fields||!actions)return;
 fields.hidden=!supabaseConfigured||(Boolean(supabaseUser)&&!passwordRecovery);
 actions.hidden=!supabaseConfigured;
 $('#saveLocalBtn').hidden=supabaseConfigured;
 $('#signInBtn').hidden=Boolean(supabaseUser)||passwordRecovery;
 $('#signUpBtn').hidden=Boolean(supabaseUser)||passwordRecovery;
 $('#resetPasswordBtn').hidden=Boolean(supabaseUser)||passwordRecovery;
 $('#saveProfileBtn').hidden=!supabaseUser||passwordRecovery;
 $('#updatePasswordBtn').hidden=!passwordRecovery;
 $('#signoutBtn').hidden=supabaseConfigured&&!supabaseUser;
 if(!supabaseConfigured){
  $('#profileNotice').textContent='Browse the public archive freely. Your optional profile and saved articles stay on this device until Supabase is configured.';
 }else if(passwordRecovery){
  $('#profileNotice').textContent='Choose a new password for your account.';
 }else if(supabaseUser){
  $('#profileNotice').textContent='Your account is connected. Saved articles sync across your signed-in devices.';
  $('#signoutBtn').textContent='Sign out';
 }else{
  $('#profileNotice').textContent='Browse publicly, or sign in to sync saved articles across devices.';
 }
 renderAccountCenter();
}
function setAccountStatus(message){$('#accountStatus').textContent=message||''}
function renderAccountSavedList(node,entries,compact=false){
 node.replaceChildren();
 if(!entries.length){
  const empty=document.createElement('div');empty.className='account-empty';
  const title=document.createElement('strong');title.textContent='Nothing saved yet';
  const copy=document.createElement('p');copy.textContent='Use the star on an article to keep it in your reading shelf.';
  const browse=document.createElement('button');browse.type='button';browse.className='account-text-link';browse.textContent='Browse archive ↗';browse.addEventListener('click',()=>{closeProfileDialog();changeTab('articles')});
  empty.append(title,copy,browse);node.append(empty);return;
 }
 entries.forEach(entry=>{
  const card=document.createElement('article');card.className=`account-saved-item${compact?' compact':''}`;
  const top=document.createElement('div');top.className='account-saved-item-top';
  const tag=document.createElement('span');tag.textContent=entry.eraLabel||entry.era||'Archive entry';
  const remove=document.createElement('button');remove.type='button';remove.className='account-remove-saved';remove.textContent='★';remove.setAttribute('aria-label',`Remove ${entry.title} from saved articles`);remove.addEventListener('click',()=>{void toggleBookmark(entry)});
  top.append(tag,remove);
  const title=document.createElement('button');title.type='button';title.className='account-saved-title';title.textContent=entry.title;title.addEventListener('click',()=>{closeProfileDialog();openArticle(entry)});
  const summary=document.createElement('p');summary.textContent=entry.summary||'Open this archive entry to read the full record.';
  const meta=document.createElement('small');meta.textContent=`${entry.date||'Date not specified'} · ${entry.location||entry.place||'South Sudan'}`;
  card.append(top,title,summary,meta);node.append(card);
 });
}
let loadedEditRequests=[];
function renderEditRequestRows(node,requests,admin=false){node.replaceChildren();if(!requests.length){const empty=document.createElement('div');empty.className='account-empty';const heading=document.createElement('strong');heading.textContent='No edit requests yet';const copy=document.createElement('p');copy.textContent=!supabaseUser?'Sign in to submit and track private correction requests.':'Open an archive article and choose “Suggest an edit” to send a correction for review.';empty.append(heading,copy);node.append(empty);return}requests.forEach(request=>{const card=document.createElement('article');card.className='account-saved-item';const status=document.createElement('div');status.className='edit-request-status';status.textContent=request.status.toUpperCase();const title=document.createElement('h4');title.textContent=request.article_title;const correction=document.createElement('p');correction.textContent=request.proposed_correction;const meta=document.createElement('small');meta.textContent=`Submitted ${new Date(request.created_at).toLocaleString()} · ${request.status}${request.admin_note?` · ${request.admin_note}`:''}`;card.append(status,title,correction,meta);if(admin){const actions=document.createElement('div');actions.className='admin-review-actions';for(const statusValue of ['approved','rejected']){const button=document.createElement('button');button.type='button';button.className='button'+(statusValue==='rejected'?' light':'');button.textContent=statusValue==='approved'?'Approve':'Reject';button.addEventListener('click',()=>void reviewEditRequest(request.id,statusValue));actions.append(button)}card.append(actions)}node.append(card)})}
async function refreshEditRequests(){if(!supabaseConfigured||!supabaseUser){loadedEditRequests=[];renderEditRequestRows($('#accountRequestsList'),[]);$('#accountRequestTotal').textContent='0';$('#requestPanelCount').textContent='0 requests';$('#sidebarRequestCount').textContent='0';$('#adminReviewSection').hidden=true;return}try{const {data,error}=await supabase.from('edit_requests').select('id,article_id,article_title,proposed_correction,reason_and_sources,status,admin_note,created_at').order('created_at',{ascending:false}).limit(100);if(error)throw error;loadedEditRequests=data||[];renderEditRequestRows($('#accountRequestsList'),loadedEditRequests);$('#accountRequestTotal').textContent=String(loadedEditRequests.length);$('#requestPanelCount').textContent=`${loadedEditRequests.length} request${loadedEditRequests.length===1?'':'s'}`;$('#sidebarRequestCount').textContent=String(loadedEditRequests.length);$('#adminReviewSection').hidden=true;await refreshAdminQueue()}catch(error){setAccountStatus(`Could not load edit requests: ${error.message}`)}}
async function refreshAdminQueue(){try{const {data,error}=await supabase.functions.invoke('edit-request-mail',{body:{action:'admin_list'}});if(error)throw error;if(data?.error)throw Error(data.error);$('#adminReviewSection').hidden=false;renderEditRequestRows($('#adminRequestsList'),data.requests||[],true)}catch(error){$('#adminReviewSection').hidden=true}}
async function reviewEditRequest(id,status){const note=window.prompt('Optional note for the requester (max 2,000 characters):','')||'';try{const {data,error}=await supabase.functions.invoke('edit-request-mail',{body:{action:'admin_review',request_id:id,status,admin_note:note}});if(error)throw error;if(data?.error)throw Error(data.error);setAccountStatus(data.emailConfigured?(data.emailSent?'Decision saved and email sent.':'Decision saved; email delivery failed.'):'Decision saved. Email provider is not configured.');await refreshEditRequests()}catch(error){setAccountStatus(`Could not review request: ${error.message}`)}}
function renderAccountCenter(){
 const preview=$('#accountPreviewList'), savedList=$('#accountSavedList');
 if(!preview||!savedList)return;
 const savedEntries=[...bookmarks].map(id=>EVENTS.find(entry=>entry.id===id)).filter(Boolean);
 const count=savedEntries.length,name=supabaseUser?(accountDisplayName||supabaseUser.email||'Member'):(storage.get('profile',{})?.name||'Guest');
 $('#accountSavedTotal').textContent=count.toLocaleString();
 $('#sidebarSavedCount').textContent=count.toLocaleString();$('#savedPanelCount').textContent=`${count} saved`;
 $('#accountSavedCaption').textContent=count?`${count} saved entr${count===1?'y':'ies'} in your private reading shelf.`:'Your saved list is private to your account.';
 $('#accountSidebarName').textContent=name;
 $('#accountSidebarState').textContent=supabaseUser?'SUPABASE SYNC':supabaseConfigured?'SIGN IN TO SYNC':'LOCAL ONLY';
 $('#accountEmail').textContent=supabaseUser?.email||'No account connected';
 $('#signoutBtn').textContent=supabaseUser?'Sign out':'Clear local data';
 const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase()||'G';
 $('#accountAvatar').textContent=initials;
 $('#accountWelcomeTitle').textContent=supabaseUser?`Welcome back, ${name.split(' ')[0]}`:'Your archive, at a glance';
 $('#accountSyncTitle').textContent=supabaseUser?'Synced to Supabase':supabaseConfigured?'Sign in to sync':'This device only';
 $('#accountSyncDescription').textContent=supabaseUser?'Your saved list is attached to your account and follows you across devices.':supabaseConfigured?'Sign in or create an account to sync saved articles across devices.':'Saved articles are stored only in this browser until account sync is configured.';
 $('#accountSyncDot').classList.toggle('connected',Boolean(supabaseUser));
 $('#accountSyncAction').textContent=supabaseUser?'Manage account ↗':supabaseConfigured?'Sign in or create account ↗':'Profile settings ↗';
 $('#accountPrivacyTitle').textContent=supabaseUser?'Private account data':'Public archive, private choices';
 $('#accountPrivacyCopy').textContent=supabaseUser?'Your saved articles are tied to your signed-in account. Row-level security restricts those records to you. Never put a service-role key in the site.':'Anyone can browse the archive. Saved articles remain in this browser until you configure and sign in to Supabase.';
 renderAccountSavedList(preview,savedEntries.slice(0,3),true);
 renderAccountSavedList(savedList,savedEntries,false);
}
function changeAccountTab(tab){
 const target=$(`#accountPanel${tab[0].toUpperCase()}${tab.slice(1)}`);
 if(!target)return;
 document.querySelectorAll('.account-panel').forEach(panel=>panel.classList.toggle('active',panel===target));
 document.querySelectorAll('#accountNav [data-account-tab]').forEach(button=>{
  const active=button.dataset.accountTab===tab;button.classList.toggle('active',active);
  if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
 });
 target.scrollIntoView({block:'nearest'});if(tab==='requests')void refreshEditRequests();
}
async function loadSupabaseAccount(user){
 const nextId=user?.id||null;
 if(nextId===loadedUserId)return true;
 loadedUserId=nextId;
 supabaseUser=user||null;
 if(!supabaseUser){
  accountDisplayName='';bookmarks=new Set(localBookmarks);setProfile();renderArticles();void refreshEditRequests();return true;
 }
 try{
  const [{data:profile,error:profileError},{data:saved,error:savedError}]=await Promise.all([
   supabase.from('profiles').select('display_name').eq('id',supabaseUser.id).maybeSingle(),
   supabase.from('saved_articles').select('article_id').eq('user_id',supabaseUser.id)
  ]);
  if(profileError)throw profileError;
  if(savedError)throw savedError;
  accountDisplayName=profile?.display_name||supabaseUser.user_metadata?.display_name||'';
  bookmarks=new Set((saved||[]).map(row=>row.article_id));
  setProfile();renderArticles();renderAccountCenter();void refreshEditRequests();return true;
 }catch(error){
  loadedUserId=undefined;
  setAccountStatus(`Signed in, but archive sync failed: ${error.message}`);
  toast('Account loaded, but saved articles could not be synced');return false;
 }
}
async function initializeSupabaseAccount(){
 passwordRecovery=new URLSearchParams(window.location.hash.slice(1)).get('type')==='recovery';
 refreshAccountDialog();
 if(!supabaseConfigured){setProfile();return}
 try{
  const {data,error}=await supabase.auth.getSession();
  if(error)throw error;
  await loadSupabaseAccount(data.session?.user||null);
  supabase.auth.onAuthStateChange((event,session)=>{
   queueMicrotask(()=>{
    if(event==='PASSWORD_RECOVERY'){passwordRecovery=true;refreshAccountDialog();$('#profileModal').classList.add('open');changeAccountTab('settings');$('#profilePassword').focus();setAccountStatus('Enter your new password below.');}
    if(event==='SIGNED_OUT')passwordRecovery=false;
    void loadSupabaseAccount(session?.user||null);
   });
  });
  if(passwordRecovery){$('#profileModal').classList.add('open');changeAccountTab('settings');$('#profilePassword').focus();setAccountStatus('Enter your new password below.');}
 }catch(error){
  setAccountStatus(`Supabase connection could not be initialized: ${error.message}`);
 }
}
async function authenticate(action){
 const email=$('#profileEmail').value.trim(), password=$('#profilePassword').value;
 if(!email){setAccountStatus('Enter the email address for your account.');$('#profileEmail').focus();return}
 if(password.length<8){setAccountStatus('Enter a password with at least 8 characters.');$('#profilePassword').focus();return}
 setAccountStatus(action==='signup'?'Creating account…':'Signing in…');
 try{
  if(action==='signup'){
   const name=$('#profileName').value.trim();
   if(!name){setAccountStatus('Add a display name before creating your account.');$('#profileName').focus();return}
   const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name:name},emailRedirectTo:window.location.href.split('#')[0]}});
   if(error)throw error;
   if(data.session){const synced=await loadSupabaseAccount(data.user);changeAccountTab('overview');setAccountStatus(synced?'Account created and signed in.':'Account created, but saved-article sync needs attention.')}
   else setAccountStatus('Account created. Check your email to verify it, then sign in here.');
  }else{
   const {data,error}=await supabase.auth.signInWithPassword({email,password});
   if(error)throw error;
   const synced=await loadSupabaseAccount(data.user);changeAccountTab('overview');setAccountStatus(synced?'Signed in. Your saved articles are synced.':'Signed in, but saved-article sync needs attention.');
  }
 }catch(error){setAccountStatus(error.message||'Authentication failed. Check the project settings and try again.')}
}
async function saveAccountName(){
 const name=$('#profileName').value.trim();
 if(!name){setAccountStatus('Enter a display name first.');$('#profileName').focus();return}
 try{
  const {error}=await supabase.from('profiles').upsert({id:supabaseUser.id,display_name:name});
  if(error)throw error;
  const {error:authError}=await supabase.auth.updateUser({data:{display_name:name}});
  if(authError)throw authError;
  accountDisplayName=name;setProfile();setAccountStatus('Display name updated.');
 }catch(error){setAccountStatus(`Could not update profile: ${error.message}`)}
}
$('#nav').addEventListener('click',e=>{if(e.target.matches('[data-tab]'))changeTab(e.target.dataset.tab)});document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>changeTab(b.dataset.go)));$('#menuBtn').addEventListener('click',()=>{const open=$('#nav').classList.toggle('open');$('#menuBtn').setAttribute('aria-expanded',String(open))});document.addEventListener('pointerdown',event=>{if($('#nav').classList.contains('open')&&!event.target.closest('.topbar')){$('#nav').classList.remove('open');$('#menuBtn').setAttribute('aria-expanded','false')}});
document.querySelectorAll('[data-topic-folder]').forEach(folder=>folder.addEventListener('click',()=>openTopicFolder(folder.dataset.topicFolder)));$('[data-saved-folder]').addEventListener('click',()=>openTopicFolder('saved'));$('#backToFolders').addEventListener('click',backToFolderShelf);
function handleArticleSearchInput(){const query=$('#articleSearch').value.trim();if($('#collectionView').hidden&&query){$('#topicSelect').value='all';$('#yearSelect').value='all';$('#sortSelect').value='relevance';bookmarksOnly=false;showCollectionContents('search')}else if(!$('#collectionView').hidden&&collectionViewMode==='search'&&!query&&$('#topicSelect').value==='all'&&$('#yearSelect').value==='all'&&$('#sortSelect').value==='relevance'&&!bookmarksOnly){$('#collectionView').hidden=true;$('#collectionShelf').hidden=false;collectionViewMode='folder'}renderArticles()}
function handleArticleFilterChange(){const narrowed=$('#topicSelect').value!=='all'||$('#yearSelect').value!=='all'||$('#sortSelect').value!=='relevance';if($('#collectionView').hidden&&narrowed)showCollectionContents('filters');else if(!$('#collectionView').hidden&&collectionViewMode==='filters'&&!narrowed&&!$('#articleSearch').value.trim()&&!bookmarksOnly){backToFolderShelf();return}renderArticles()}
$('#articleSearch').addEventListener('input',handleArticleSearchInput);
['sortSelect','topicSelect','yearSelect'].forEach(id=>$('#'+id).addEventListener('change',handleArticleFilterChange));
$('#filterToggle').addEventListener('click',()=>setFilterPopover());
$('#filterClose').addEventListener('click',()=>setFilterPopover(false,true));
$('#filterDone').addEventListener('click',()=>setFilterPopover(false,true));
$('#resetFilterOptions').addEventListener('click',()=>{$('#topicSelect').value='all';$('#yearSelect').value='all';$('#sortSelect').value='relevance';bookmarksOnly=false;renderArticles();$('#sortSelect').focus()});
$('#clearFilters').addEventListener('click',()=>{$('#articleSearch').value='';$('#topicSelect').value='all';$('#yearSelect').value='all';$('#sortSelect').value='relevance';bookmarksOnly=false;renderArticles();setFilterPopover(false);$('#articleSearch').focus()});
document.addEventListener('pointerdown',event=>{if(!$('#searchToolbar').contains(event.target)&&!$('#filterPopover').hidden)setFilterPopover(false)});$('#homeSearch').addEventListener('input',e=>renderHomeResults(e.target.value));$('#homeSearchBtn').addEventListener('click',()=>{const q=$('#homeSearch').value.trim();changeTab('articles');if(q){$('#articleSearch').value=q;showCollectionContents('search');renderArticles();$('#searchToolbar').scrollIntoView({behavior:'smooth',block:'start'})}else $('#collectionShelf').scrollIntoView({behavior:'smooth',block:'start'})});$('#homeSearch').addEventListener('keydown',e=>{if(e.key==='Enter')$('#homeSearchBtn').click()});$('#savedBtn').addEventListener('click',()=>{changeTab('articles');openTopicFolder('saved')});$('#showSavedBtn').addEventListener('click',()=>{bookmarksOnly=!bookmarksOnly;renderArticles()});$('#readerSaveBtn').addEventListener('click',async()=>{if(!activeArticle)return;await toggleBookmark(activeArticle);$('#readerSaveBtn').textContent=`${bookmarks.has(activeArticle.id)?'★ '+uiText('Saved'):'☆ '+uiText('Save article')}`});$('#articleOptionsToggle').addEventListener('click',()=>{const menu=$('#articleOptionsMenu'),open=menu.hidden;menu.hidden=!open;$('#articleOptionsToggle').setAttribute('aria-expanded',String(open))});$('#suggestEditBtn').addEventListener('click',()=>{if(!supabaseUser){closeModal();setAccountStatus('');$('#profileModal').classList.add('open');changeAccountTab('settings');setAccountStatus('Sign in to submit and track edit suggestions.');$('#profileEmail').focus();return}$('#articleOptionsMenu').hidden=true;$('#articleOptionsToggle').setAttribute('aria-expanded','false');$('#editSuggestionForm').hidden=false;$('#editSuggestionText').focus()});$('#cancelEditSuggestion').addEventListener('click',()=>{$('#editSuggestionForm').hidden=true});$('#readerCopyLinkBtn').addEventListener('click',async()=>{const link=new URL(window.location.href);link.hash=`article=${encodeURIComponent(activeArticle.id)}`;try{await navigator.clipboard.writeText(link.toString());toast('Article link copied')}catch{toast('Could not copy link on this browser')}});$('#editSuggestionForm').addEventListener('submit',async event=>{event.preventDefault();if(!supabaseUser||!activeArticle)return;const correction=$('#editSuggestionText').value.trim(),reason=$('#editSuggestionReason').value.trim();if(!correction){$('#editSuggestionText').focus();return}const submit=event.submitter||event.currentTarget.querySelector('[type="submit"]');submit.disabled=true;$('#editSuggestionStatus').textContent='Submitting securely…';try{const {data,error}=await supabase.from('edit_requests').insert({user_id:supabaseUser.id,article_id:String(activeArticle.id),article_title:activeArticle.title,proposed_correction:correction,reason_and_sources:reason}).select('id').single();if(error)throw error;let emailMessage='';try{const {data:emailData,error:emailError}=await supabase.functions.invoke('edit-request-mail',{body:{action:'notify_admin',request_id:data.id}});if(emailError)throw emailError;if(!emailData?.configured)emailMessage=' Email notifications are not configured; your request is still safely queued.';else if(!emailData.sent)emailMessage=' The request is queued, but the admin email could not be sent.'}catch{emailMessage=' The request is queued; email notification could not be confirmed.'}$('#editSuggestionStatus').textContent=`Submitted for admin review.${emailMessage}`;$('#editSuggestionText').value='';$('#editSuggestionReason').value='';await refreshEditRequests();setTimeout(()=>$('#editSuggestionForm').hidden=true,2600)}catch(error){$('#editSuggestionStatus').textContent=`Could not submit: ${error.message}`}finally{submit.disabled=false}});$('#modalClose').addEventListener('click',closeModal);$('#articleModal').addEventListener('click',e=>{if(e.target.id==='articleModal')closeModal()});document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#nav').classList.contains('open')){$('#nav').classList.remove('open');$('#menuBtn').setAttribute('aria-expanded','false')}if(!$('#filterPopover').hidden)setFilterPopover(false,true);closeModal();if($('#profileModal').classList.contains('open')){$('#profileModal').classList.remove('open');if(profileReturnFocus?.isConnected)profileReturnFocus.focus()}return}if(e.key==='Tab'){const dialog=$('#articleModal').classList.contains('open')?$('#articleModal'):$('#profileModal').classList.contains('open')?$('#profileModal'):null;if(!dialog)return;const items=[...dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(x=>x.offsetParent!==null);if(!items.length)return;const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
const uiTranslations={
 fr:{Home:'Accueil',Articles:'Articles',Timeline:'Chronologie',Sources:'Sources',About:'À propos',Saved:'Enregistrés',Overview:'Vue d’ensemble','Saved articles':'Articles enregistrés','Edit requests':'Demandes de correction',Settings:'Paramètres','Profile & security':'Profil et sécurité','Filters & sorting':'Filtres et tri','Sort by':'Trier par',Topic:'Thème','Year / period':'Année / période','All topics':'Tous les thèmes','All years':'Toutes les années','Reset options':'Réinitialiser les filtres',Done:'Terminé','Browse archive':'Parcourir les archives','Your archive, at a glance':'Votre archive en un coup d’œil','Display name':'Nom affiché',Email:'E-mail',Password:'Mot de passe','Sign in':'Se connecter','Create account':'Créer un compte','Suggest an edit':'Suggérer une correction','Submit for review':'Soumettre pour examen','Interface language':'Langue de l’interface','Reading text size':'Taille du texte','Reduce interface motion':'Réduire les animations'},
 es:{Home:'Inicio',Articles:'Artículos',Timeline:'Cronología',Sources:'Fuentes',About:'Acerca de',Saved:'Guardados',Overview:'Resumen','Saved articles':'Artículos guardados','Edit requests':'Solicitudes de corrección',Settings:'Ajustes','Profile & security':'Perfil y seguridad','Filters & sorting':'Filtros y orden','Sort by':'Ordenar por',Topic:'Tema','Year / period':'Año / período','All topics':'Todos los temas','All years':'Todos los años','Reset options':'Restablecer filtros',Done:'Listo','Browse archive':'Explorar archivo','Your archive, at a glance':'Tu archivo de un vistazo','Display name':'Nombre para mostrar',Email:'Correo electrónico',Password:'Contraseña','Sign in':'Iniciar sesión','Create account':'Crear cuenta','Suggest an edit':'Sugerir una corrección','Submit for review':'Enviar para revisión','Interface language':'Idioma de la interfaz','Reading text size':'Tamaño del texto','Reduce interface motion':'Reducir movimiento'},
 pt:{Home:'Início',Articles:'Artigos',Timeline:'Cronologia',Sources:'Fontes',About:'Sobre',Saved:'Salvos',Overview:'Visão geral','Saved articles':'Artigos salvos','Edit requests':'Solicitações de correção',Settings:'Configurações','Profile & security':'Perfil e segurança','Filters & sorting':'Filtros e ordenação','Sort by':'Ordenar por',Topic:'Tema','Year / period':'Ano / período','All topics':'Todos os temas','All years':'Todos os anos','Reset options':'Limpar filtros',Done:'Concluir','Browse archive':'Explorar arquivo','Your archive, at a glance':'Seu arquivo em resumo','Display name':'Nome de exibição',Email:'E-mail',Password:'Senha','Sign in':'Entrar','Create account':'Criar conta','Suggest an edit':'Sugerir uma correção','Submit for review':'Enviar para análise','Interface language':'Idioma da interface','Reading text size':'Tamanho do texto','Reduce interface motion':'Reduzir movimento'},
 de:{Home:'Startseite',Articles:'Artikel',Timeline:'Zeitleiste',Sources:'Quellen',About:'Über uns',Saved:'Gespeichert',Overview:'Übersicht','Saved articles':'Gespeicherte Artikel','Edit requests':'Korrekturanfragen',Settings:'Einstellungen','Profile & security':'Profil und Sicherheit','Filters & sorting':'Filter und Sortierung','Sort by':'Sortieren nach',Topic:'Thema','Year / period':'Jahr / Zeitraum','All topics':'Alle Themen','All years':'Alle Jahre','Reset options':'Filter zurücksetzen',Done:'Fertig','Browse archive':'Archiv durchsuchen','Your archive, at a glance':'Dein Archiv im Überblick','Display name':'Anzeigename',Email:'E-Mail',Password:'Passwort','Sign in':'Anmelden','Create account':'Konto erstellen','Suggest an edit':'Korrektur vorschlagen','Submit for review':'Zur Prüfung einreichen','Interface language':'Anzeigesprache','Reading text size':'Textgröße','Reduce interface motion':'Bewegungen reduzieren'},
 sw:{Home:'Mwanzo',Articles:'Makala',Timeline:'Ratiba ya matukio',Sources:'Vyanzo',About:'Kuhusu',Saved:'Zilizohifadhiwa',Overview:'Muhtasari','Saved articles':'Makala zilizohifadhiwa','Edit requests':'Maombi ya marekebisho',Settings:'Mipangilio','Profile & security':'Wasifu na usalama','Filters & sorting':'Vichujio na mpangilio','Sort by':'Panga kwa',Topic:'Mada','Year / period':'Mwaka / kipindi','All topics':'Mada zote','All years':'Miaka yote','Reset options':'Futa vichujio',Done:'Tayari','Browse archive':'Vinjari kumbukumbu','Your archive, at a glance':'Kumbukumbu yako kwa muhtasari','Display name':'Jina la kuonyesha',Email:'Barua pepe',Password:'Nenosiri','Sign in':'Ingia','Create account':'Fungua akaunti','Suggest an edit':'Pendekeza marekebisho','Submit for review':'Wasilisha ikaguliwe','Interface language':'Lugha ya kiolesura','Reading text size':'Ukubwa wa maandishi','Reduce interface motion':'Punguza mjongeo'},
 ar:{Home:'الرئيسية',Articles:'المقالات',Timeline:'الخط الزمني',Sources:'المصادر',About:'حول الأرشيف',Saved:'المحفوظات',Overview:'نظرة عامة','Saved articles':'المقالات المحفوظة','Edit requests':'طلبات التعديل',Settings:'الإعدادات','Profile & security':'الملف الشخصي والأمان','Filters & sorting':'التصفية والترتيب','Sort by':'ترتيب حسب',Topic:'الموضوع','Year / period':'السنة / الفترة','All topics':'كل الموضوعات','All years':'كل السنوات','Reset options':'إعادة ضبط الخيارات',Done:'تم','Browse archive':'تصفح الأرشيف','Your archive, at a glance':'أرشيفك في لمحة','Display name':'اسم العرض',Email:'البريد الإلكتروني',Password:'كلمة المرور','Sign in':'تسجيل الدخول','Create account':'إنشاء حساب','Suggest an edit':'اقترح تعديلاً','Submit for review':'إرسال للمراجعة','Interface language':'لغة الواجهة','Reading text size':'حجم نص القراءة','Reduce interface motion':'تقليل الحركة'}
};
const extendedTranslations={
 fr:{'Browse by theme':'Parcourir par thème','Archive folders':'Dossiers d’archives','Assassinations':'Assassinats','Corruption & accountability':'Corruption et responsabilité','Conflict & peace':'Conflit et paix','Culture & communities':'Culture et communautés','Politics & leadership':'Politique et leadership','Women & youth':'Femmes et jeunesse','Read entry':'Lire le dossier','More options ▾':'Plus d’options ▾','Save article':'Enregistrer l’article','Copy article link':'Copier le lien','Suggest a correction':'Suggérer une correction','Proposed correction':'Correction proposée','Reason and source URL (optional)':'Motif et URL de la source (facultatif)','Submit for review':'Soumettre pour examen','Go back to folders':'Retour aux dossiers','Search the archive…':'Rechercher dans les archives…'},
 es:{'Browse by theme':'Explorar por tema','Archive folders':'Carpetas del archivo','Assassinations':'Asesinatos','Corruption & accountability':'Corrupción y rendición de cuentas','Conflict & peace':'Conflicto y paz','Culture & communities':'Cultura y comunidades','Politics & leadership':'Política y liderazgo','Women & youth':'Mujeres y juventud','Read entry':'Leer registro','More options ▾':'Más opciones ▾','Save article':'Guardar artículo','Copy article link':'Copiar enlace','Suggest a correction':'Sugerir una corrección','Proposed correction':'Corrección propuesta','Reason and source URL (optional)':'Motivo y URL de la fuente (opcional)','Submit for review':'Enviar para revisión','Go back to folders':'Volver a carpetas','Search the archive…':'Buscar en el archivo…'},
 pt:{'Browse by theme':'Explorar por tema','Archive folders':'Pastas do arquivo','Assassinations':'Assassinatos','Corruption & accountability':'Corrupção e prestação de contas','Conflict & peace':'Conflito e paz','Culture & communities':'Cultura e comunidades','Politics & leadership':'Política e liderança','Women & youth':'Mulheres e juventude','Read entry':'Ler registro','More options ▾':'Mais opções ▾','Save article':'Salvar artigo','Copy article link':'Copiar link','Suggest a correction':'Sugerir correção','Proposed correction':'Correção proposta','Reason and source URL (optional)':'Motivo e URL da fonte (opcional)','Submit for review':'Enviar para análise','Go back to folders':'Voltar às pastas','Search the archive…':'Pesquisar no arquivo…'},
 de:{'Browse by theme':'Nach Thema durchsuchen','Archive folders':'Archivordner','Assassinations':'Attentate','Corruption & accountability':'Korruption und Rechenschaft','Conflict & peace':'Konflikt und Frieden','Culture & communities':'Kultur und Gemeinschaften','Politics & leadership':'Politik und Führung','Women & youth':'Frauen und Jugend','Read entry':'Eintrag lesen','More options ▾':'Weitere Optionen ▾','Save article':'Artikel speichern','Copy article link':'Artikellink kopieren','Suggest a correction':'Korrektur vorschlagen','Proposed correction':'Vorgeschlagene Korrektur','Reason and source URL (optional)':'Begründung und Quellen-URL (optional)','Submit for review':'Zur Prüfung einreichen','Go back to folders':'Zurück zu Ordnern','Search the archive…':'Archiv durchsuchen…'},
 sw:{'Browse by theme':'Vinjari kwa mada','Archive folders':'Folda za kumbukumbu','Assassinations':'Mauaji ya kisiasa','Corruption & accountability':'Ufisadi na uwajibikaji','Conflict & peace':'Migogoro na amani','Culture & communities':'Utamaduni na jamii','Politics & leadership':'Siasa na uongozi','Women & youth':'Wanawake na vijana','Read entry':'Soma rekodi','More options ▾':'Chaguo zaidi ▾','Save article':'Hifadhi makala','Copy article link':'Nakili kiungo','Suggest a correction':'Pendekeza marekebisho','Proposed correction':'Marekebisho yaliyopendekezwa','Reason and source URL (optional)':'Sababu na kiungo cha chanzo (si lazima)','Submit for review':'Wasilisha ikaguliwe','Go back to folders':'Rudi kwenye folda','Search the archive…':'Tafuta kwenye kumbukumbu…'},
 ar:{'Browse by theme':'تصفح حسب الموضوع','Archive folders':'مجلدات الأرشيف','Assassinations':'الاغتيالات','Corruption & accountability':'الفساد والمساءلة','Conflict & peace':'النزاع والسلام','Culture & communities':'الثقافة والمجتمعات','Politics & leadership':'السياسة والقيادة','Women & youth':'النساء والشباب','Read entry':'اقرأ السجل','More options ▾':'خيارات أخرى ▾','Save article':'احفظ المقال','Copy article link':'انسخ رابط المقال','Suggest a correction':'اقترح تصحيحاً','Proposed correction':'التصحيح المقترح','Reason and source URL (optional)':'السبب ورابط المصدر (اختياري)','Submit for review':'أرسل للمراجعة','Go back to folders':'العودة إلى المجلدات','Search the archive…':'ابحث في الأرشيف…'}
};
const functionalTranslations={fr:{'Read feature':'Lire l’article','Saved':'Enregistré','Save':'Enregistrer','Remove':'Retirer','Remove saved article':'Retirer des articles enregistrés','IMAGE PREVIEW · VERIFY MATCH':'APERÇU VISUEL · VÉRIFIER'},es:{'Read feature':'Leer artículo','Saved':'Guardado','Save':'Guardar','Remove':'Quitar','Remove saved article':'Quitar de guardados','IMAGE PREVIEW · VERIFY MATCH':'VISTA PREVIA · VERIFICAR'},pt:{'Read feature':'Ler artigo','Saved':'Salvo','Save':'Salvar','Remove':'Remover','Remove saved article':'Remover dos salvos','IMAGE PREVIEW · VERIFY MATCH':'PRÉVIA DA IMAGEM · VERIFICAR'},de:{'Read feature':'Artikel lesen','Saved':'Gespeichert','Save':'Speichern','Remove':'Entfernen','Remove saved article':'Aus gespeicherten entfernen','IMAGE PREVIEW · VERIFY MATCH':'BILDVORSCHAU · ÜBERPRÜFEN'},sw:{'Read feature':'Soma makala','Saved':'Imehifadhiwa','Save':'Hifadhi','Remove':'Ondoa','Remove saved article':'Ondoa kwenye zilizohifadhiwa','IMAGE PREVIEW · VERIFY MATCH':'HAKIKI YA PICHA · THIBITISHA'},ar:{'Read feature':'اقرأ المقال','Saved':'محفوظ','Save':'احفظ','Remove':'إزالة','Remove saved article':'أزل من المحفوظات','IMAGE PREVIEW · VERIFY MATCH':'معاينة الصورة · تحقّق'}};
function uiText(english){const lang=storage.get('language','en');return functionalTranslations[lang]?.[english]||extendedTranslations[lang]?.[english]||uiTranslations[lang]?.[english]||english}
let dropdownsEnhanced=false;
function enhanceDropdowns(){
 if(dropdownsEnhanced)return;dropdownsEnhanced=true;
 const valueDescriptor=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
 document.querySelectorAll('select').forEach((select,index)=>{
  if(select.dataset.glassEnhanced)return;select.dataset.glassEnhanced='true';
  const wrapper=document.createElement('div');wrapper.className='glass-select';
  select.before(wrapper);wrapper.append(select);
  const label=select.getAttribute('aria-label')||select.labels?.[0]?.textContent?.trim()||`Select option ${index+1}`;
  const trigger=document.createElement('button');trigger.type='button';trigger.className='glass-select-trigger';trigger.id=`${select.id||`glassSelect${index}`}Trigger`;trigger.setAttribute('role','combobox');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',`${trigger.id}Listbox`);trigger.setAttribute('aria-label',label);trigger.innerHTML='<span class="glass-select-value"></span><span class="glass-select-chevron" aria-hidden="true"></span>';
  const menu=document.createElement('div');menu.className='glass-select-menu';menu.id=`${trigger.id}Listbox`;menu.setAttribute('role','listbox');menu.setAttribute('aria-label',label);menu.hidden=true;wrapper.append(trigger,menu);
  select.classList.add('glass-select-native');select.setAttribute('aria-hidden','true');select.tabIndex=-1;
  const sync=()=>{
   const current=select.selectedOptions[0];wrapper.querySelector('.glass-select-value').textContent=current?.textContent||'';trigger.setAttribute('aria-valuetext',current?.textContent||'');menu.replaceChildren();
   [...select.options].forEach((option,optionIndex)=>{const item=document.createElement('button');item.type='button';item.className='glass-select-option';item.id=`${trigger.id}Option${optionIndex}`;item.setAttribute('role','option');item.setAttribute('aria-selected',String(option.selected));item.setAttribute('aria-disabled',String(option.disabled));item.tabIndex=-1;item.disabled=option.disabled;item.textContent=option.textContent;item.addEventListener('click',()=>{select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));close(true)});menu.append(item)});
  };
  const close=(restoreFocus=false)=>{wrapper.classList.remove('open');menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(restoreFocus)trigger.focus()};
  const open=(edge)=>{document.querySelectorAll('.glass-select.open').forEach(other=>{if(other!==wrapper)other.__close(false)});wrapper.classList.add('open');menu.hidden=false;trigger.setAttribute('aria-expanded','true');const options=[...menu.querySelectorAll('[role="option"]:not(:disabled)')];const selected=options.find(item=>item.getAttribute('aria-selected')==='true');(edge==='last'?options.at(-1):edge==='first'?options[0]:selected||options[0])?.focus()};
  wrapper.__close=close;trigger.addEventListener('click',()=>wrapper.classList.contains('open')?close(false):open());
  trigger.addEventListener('keydown',event=>{if(['ArrowDown','ArrowUp','Enter',' '].includes(event.key)){event.preventDefault();open()}else if(event.key==='Home'){event.preventDefault();open('first')}else if(event.key==='End'){event.preventDefault();open('last')}});
  menu.addEventListener('keydown',event=>{const options=[...menu.querySelectorAll('[role="option"]:not(:disabled)')],current=options.indexOf(document.activeElement);let next=-1;if(event.key==='ArrowDown')next=Math.min(current+1,options.length-1);else if(event.key==='ArrowUp')next=Math.max(current-1,0);else if(event.key==='Home')next=0;else if(event.key==='End')next=options.length-1;else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);return}else if(event.key==='Tab'){close(true);return}if(next>=0){event.preventDefault();options[next]?.focus()}});
  select.addEventListener('change',sync);select.focus=options=>trigger.focus(options);
  if(valueDescriptor)Object.defineProperty(select,'value',{configurable:true,get(){return valueDescriptor.get.call(this)},set(value){valueDescriptor.set.call(this,value);sync()}});
  select.labels?.forEach(labelElement=>labelElement.addEventListener('click',event=>{event.preventDefault();trigger.focus()}));
  const observer=new MutationObserver(sync);observer.observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','selected','label','value']});sync();
 });
 document.addEventListener('pointerdown',event=>{if(!event.target.closest('.glass-select'))document.querySelectorAll('.glass-select.open').forEach(wrapper=>wrapper.__close(false))});
 document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;const wrapper=[...document.querySelectorAll('.glass-select.open')].at(-1);if(wrapper){event.preventDefault();event.stopImmediatePropagation();wrapper.__close(true)}},true);
}
function applyInterfaceLanguage(language){enhanceDropdowns();const lang=uiTranslations[language]?language:'en';const dict={...(uiTranslations[lang]||{}),...(extendedTranslations[lang]||{}),...(functionalTranslations[lang]||{})};const all={...uiTranslations.fr,...uiTranslations.es,...uiTranslations.pt,...uiTranslations.de,...uiTranslations.sw,...uiTranslations.ar,...extendedTranslations.fr,...extendedTranslations.es,...extendedTranslations.pt,...extendedTranslations.de,...extendedTranslations.sw,...extendedTranslations.ar,...functionalTranslations.fr,...functionalTranslations.es,...functionalTranslations.pt,...functionalTranslations.de,...functionalTranslations.sw,...functionalTranslations.ar};const reverse=new Map(Object.entries(all).map(([key,value])=>[value,key]));const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode(node){if(node.parentElement?.closest('.article-body,.article-card,.mini-result,.folder-file,#modalBody,#modalTitle,#visualTitle,.account-saved-item,.edit-suggestion-form textarea'))return NodeFilter.FILTER_REJECT;return node.nodeValue.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}});let node;while((node=walker.nextNode())){const raw=node.nodeValue,trim=raw.trim(),key=dict[trim]?trim:reverse.get(trim);if(key){const leading=raw.match(/^\s*/)?.[0]||'',trailing=raw.match(/\s*$/)?.[0]||'';node.nodeValue=leading+(dict[key]||key)+trailing}}document.querySelectorAll('.card-open-hint').forEach(button=>{const editorial=button.closest('.editorial-article-card'),label=uiText(editorial?'Read feature':'Read entry'),title=button.closest('.article-card')?.querySelector('.card-title')?.textContent||'';if(button.firstChild?.nodeType===Node.TEXT_NODE)button.firstChild.nodeValue=label+' ';button.setAttribute('aria-label',`${label} ${title}`)});document.querySelectorAll('.editorial-article-card .article-card-image-note').forEach(note=>note.textContent=uiText('IMAGE PREVIEW · VERIFY MATCH'));document.querySelectorAll('.article-card .bookmark').forEach(button=>{const saved=button.getAttribute('aria-pressed')==='true',title=button.closest('.article-card')?.querySelector('.card-title')?.textContent||'';button.title=saved?uiText('Remove saved article'):uiText('Save article');button.setAttribute('aria-label',`${saved?uiText('Remove'):uiText('Save')} ${title}`)});if(activeArticle)$('#readerSaveBtn').textContent=`${bookmarks.has(activeArticle.id)?'★ '+uiText('Saved'):'☆ '+uiText('Save article')}`;document.querySelectorAll('[placeholder],[aria-label],[title]').forEach(element=>{if(element.closest('.article-card,.article-body,.account-saved-item'))return;for(const attribute of ['placeholder','aria-label','title']){const value=element.getAttribute(attribute);if(!value)continue;const trimmed=value.trim(),key=dict[trimmed]?trimmed:reverse.get(trimmed);if(key)element.setAttribute(attribute,dict[key]||key)}});document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';storage.set('language',lang);$('#languageSelect').value=lang;$('#preferencesLanguage').value=lang}
const currentLanguage=storage.get('language','en');$('#languageSelect').value=currentLanguage;$('#preferencesLanguage').value=currentLanguage;$('#languageSelect').addEventListener('change',e=>applyInterfaceLanguage(e.target.value));$('#preferencesLanguage').addEventListener('change',e=>applyInterfaceLanguage(e.target.value));
const savedTextScale=storage.get('textScale','standard');$('#textScalePreference').value=savedTextScale;document.documentElement.dataset.readingScale=savedTextScale;$('#textScalePreference').addEventListener('change',e=>{document.documentElement.dataset.readingScale=e.target.value;storage.set('textScale',e.target.value)});
const reducedMotion=storage.get('reducedMotion',false);$('#reducedMotionPreference').checked=reducedMotion;document.documentElement.classList.toggle('reduce-motion',reducedMotion);$('#reducedMotionPreference').addEventListener('change',e=>{document.documentElement.classList.toggle('reduce-motion',e.target.checked);storage.set('reducedMotion',e.target.checked)});
applyInterfaceLanguage(currentLanguage);
let profileReturnFocus=null;
function closeProfileDialog(){
 $('#profileModal').classList.remove('open');
 if(profileReturnFocus?.isConnected)profileReturnFocus.focus();
}
$('#profileBtn').addEventListener('click',()=>{
 profileReturnFocus=document.activeElement;setAccountStatus('');
 $('#profileModal').classList.add('open');changeAccountTab(supabaseConfigured&&!supabaseUser?'settings':'overview');
 $('#profileName').value=supabaseUser?accountDisplayName:(storage.get('profile',{})?.name||'');
 $('#profileEmail').value=supabaseUser?.email||'';$('#profilePassword').value='';
 refreshAccountDialog();
 (supabaseConfigured&&!supabaseUser?$('#profileEmail'):$('#profileName')).focus();
});
$('#profileClose').addEventListener('click',closeProfileDialog);
$('#accountNav').addEventListener('click',e=>{const button=e.target.closest('[data-account-tab]');if(button)changeAccountTab(button.dataset.accountTab)});
document.querySelectorAll('[data-account-tab]').forEach(button=>{if(!button.closest('#accountNav'))button.addEventListener('click',()=>changeAccountTab(button.dataset.accountTab))});
document.querySelectorAll('[data-account-go]').forEach(button=>button.addEventListener('click',()=>{closeProfileDialog();changeTab(button.dataset.accountGo)}));
$('#profileModal').addEventListener('click',e=>{if(e.target.id==='profileModal')closeProfileDialog()});
$('#profileForm').addEventListener('submit',e=>{
 e.preventDefault();if(supabaseConfigured)return;
 const name=$('#profileName').value.trim();
 if(!name){setAccountStatus('Enter a display name.');$('#profileName').focus();return}
 storage.set('profile',{name});setProfile();setAccountStatus('Local profile saved on this device.');toast('Profile saved on this device');
});
$('#signInBtn').addEventListener('click',()=>authenticate('signin'));
$('#signUpBtn').addEventListener('click',()=>authenticate('signup'));
$('#saveProfileBtn').addEventListener('click',saveAccountName);
$('#updatePasswordBtn').addEventListener('click',async()=>{
 const password=$('#profilePassword').value;
 if(password.length<8){setAccountStatus('Enter a new password with at least 8 characters.');$('#profilePassword').focus();return}
 const {error}=await supabase.auth.updateUser({password});
 if(error){setAccountStatus(`Could not update password: ${error.message}`);return}
 passwordRecovery=false;$('#profilePassword').value='';window.history.replaceState({},document.title,window.location.pathname+window.location.search);refreshAccountDialog();setAccountStatus('Password updated successfully.');
});
$('#resetPasswordBtn').addEventListener('click',async()=>{
 const email=$('#profileEmail').value.trim();
 if(!email){setAccountStatus('Enter your email address first.');$('#profileEmail').focus();return}
 try{
  const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.href.split('#')[0]});
  setAccountStatus(error?`Could not send reset email: ${error.message}`:'If that email has an account, a password-reset link is on its way.');
 }catch(error){setAccountStatus(`Could not send reset email: ${error.message}`)}
});
$('#signoutBtn').addEventListener('click',async()=>{
 if(supabaseUser){const {error}=await supabase.auth.signOut();if(error){setAccountStatus(`Could not sign out: ${error.message}`);return}await loadSupabaseAccount(null);setAccountStatus('Signed out. This browser’s local saved articles remain available.');return}
 storage.set('profile',null);localBookmarks.clear();storage.set('bookmarks',[]);bookmarks=new Set();setProfile();renderArticles();setAccountStatus('Local profile and local saved articles cleared.');
});
await initializeSupabaseAccount();
$('#metricCount').textContent=EVENTS.length.toLocaleString();$('#footerCount').textContent=`${EVENTS.length.toLocaleString()} supplied entries`;buildYears();renderHomeFeatured();renderArticles();renderTimeline();setProfile();const linkedArticle=new URLSearchParams(window.location.hash.slice(1)).get('article');if(linkedArticle){const entry=EVENTS.find(item=>String(item.id)===linkedArticle);if(entry)openArticle(entry)}
}
startArchiveApp().catch(error=>console.error('Archive app could not start:',error));
