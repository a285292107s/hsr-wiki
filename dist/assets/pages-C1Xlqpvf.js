const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/currency-catalog-5LuVE_y8.css","assets/currency-trait-browser-BzRayk6U.css","assets/currency-role-hero-rP2LuTT0.js","assets/rolldown-runtime-DK3Fl9T5.js","assets/currency-role-hero-sijIpr_t.css","assets/currency-role-sections-m69qPDZD.js","assets/currency-role-sections-BjIFRyru.css","assets/currency-role-gear-DiQgaJiP.js","assets/currency-role-gear-PMCEUH0J.css","assets/currency-role-skills-CgMROoZa.js","assets/currency-role-skills-LR1BOqsA.css"])))=>i.map(i=>d[i]);
import{t as e}from"./rolldown-runtime-DK3Fl9T5.js";import{D as t,H as n,L as r,M as i,O as a,T as o,V as s,a as c,c as l,i as u,l as d,r as f,w as p,x as m}from"./api-BgvaCLFI.js";import{t as h}from"./messages-D3x-v9GY.js";import{D as g,E as _,d as v,f as y,g as b,h as ee,m as x,p as S,v as C}from"./index-BX5sOs2f.js";import{A as te,B as ne,D as w,F as re,I as T,M as E,R as ie,U as ae,W as D,c as O,i as oe,k,p as A,q as j}from"./image-CyRc5XGA.js";import{n as se}from"./monster-family-BJhAoM7l.js";import{r as ce}from"./endgame-BZemyBmG.js";import{c as M,l as N}from"./currency-role-DoGtytIW.js";var le=new Intl.Collator(`en`,{numeric:!0});function P(e,t){return le.compare(t.releaseVersion??``,e.releaseVersion??``)}async function F(){return(await n().catch(()=>null))?.version_label??``}function I(e,t){let n=t.trim();return n&&e?.trim()===n?n:void 0}function L(e){if(!e)return``;let t=j(h(`home.releaseTitle`,{version:e}));return`<span class="nk-cat-release" title="${t}"><span class="nk-sr-only">${t}</span><span aria-hidden="true">v${j(e)}</span></span>`}var R=`<svg class="nk-cat-select__star" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.26L21.5 9.3l-4.75 4.4 1.15 6.8L12 17.3l-5.9 3.2 1.15-6.8L2.5 9.3l6.6-1.04z"/></svg>`,z=()=>_(()=>Promise.resolve({}),__vite__mapDeps([0])),ue=()=>_(()=>Promise.resolve({}),__vite__mapDeps([1])),de={id:`character`,titleKey:`catalog.character.title`,subtitle:`CHARACTER INDEX`,searchKey:`catalog.character.search`,gridClass:`nk-idx-grid`,async fetchData(){let[e,t]=await Promise.all([m(),F()]),n=p(),r=[];for(let i of e){if(!i.name||o(i.id)&&a(i.id)!==n)continue;let e=i.element.toLowerCase(),s=i.path.toLowerCase(),c=String(i.id);r.push({id:c,name:i.name,releaseVersion:i.release_version?.trim(),currentRelease:I(i.release_version,t),href:`/character/${c}`,avatar:w(c),elemImg:k(e),pathImg:D(s),element:e,path:s,rarity:i.rarity})}return r.sort((e,t)=>{let n=P(e,t);if(n)return n;let r=Number(e.id)>=8e3;return r===Number(t.id)>=8e3?Number(t.id)-Number(e.id):r?1:-1}),r},buildFilters(e){let t={},n={};e.forEach(e=>{e.path&&e.pathImg&&(t[String(e.path)]=String(e.pathImg)),e.element&&e.elemImg&&(n[String(e.element)]=String(e.elemImg))});let r=[...new Set(e.map(e=>String(e.path||``)).filter(Boolean))],i=[...new Set(e.map(e=>String(e.element||``)).filter(Boolean))];return[{key:`path`,labelKey:`catalog.filter.path`,options:[{val:``,labelKey:`catalog.all`},...r.map(e=>({val:e,label:C(e),icon:t[e]}))]},{key:`element`,labelKey:`catalog.filter.element`,options:[{val:``,labelKey:`catalog.all`},...i.map(e=>({val:e,label:b(e),icon:n[e]}))]},{key:`rarity`,labelKey:`catalog.filter.rarity`,options:[{val:``,labelKey:`catalog.all`},{val:`5`,label:R+`5`},{val:`4`,label:R+`4`}]}]},renderCard(e,t){let n=`★`.repeat(Number(e.rarity)||5),r=String(e.element||``),i=String(e.path||``),a=O(String(e.avatar||``),{alt:e.name,loading:`lazy`});return`<a class="nk-idx-card" href="${j(e.href)}" data-rarity="${j(e.rarity)}" title="${j(e.name)}" style="--i:${t}">
    <span class="nk-idx-card__portrait">
      ${a}
      ${L(e.currentRelease)}
    </span>
    <span class="nk-idx-card__body">
      <span class="nk-idx-card__name-row">
        <span class="nk-idx-card__name">${j(e.name)}</span>
      </span>
      <span class="nk-idx-card__stars-row" aria-hidden="true">${n}</span>
      <span class="nk-idx-card__meta">
        <span class="nk-idx-card__tag">
          ${e.elemImg?O(String(e.elemImg),{className:`nk-idx-card__icon`}):``}
          <span class="nk-idx-card__tag-text">${j(b(r))}</span>
        </span>
        <span class="nk-idx-card__tag">
          ${e.pathImg?O(String(e.pathImg),{className:`nk-idx-card__icon`}):``}
          <span class="nk-idx-card__tag-text">${j(C(i))}</span>
        </span>
      </span>
    </span>
  </a>`}},B={id:`lightcone`,titleKey:`catalog.lightcone.title`,subtitle:`LIGHT CONES`,searchKey:`catalog.lightcone.search`,gridClass:`nk-cat-grid nk-lc-grid`,async fetchData(){let[e,t]=await Promise.all([r(),F()]),n=[];for(let r of e){if(!r.name)continue;let e=(r.path||``).toLowerCase();n.push({id:String(r.id),name:r.name,releaseVersion:r.release_version?.trim(),currentRelease:I(r.release_version,t),href:`/lightcone/${r.id}`,img:ne(String(r.id)),pathImg:D(e),path:e,rarity:r.rarity,skillName:r.skill_name})}return n.sort((e,t)=>{let n=P(e,t);if(n)return n;let r=Number(e.id),i=Number(t.id),a=+(r>=24e3),o=+(i>=24e3);return a===o?i-r:a-o}),n},buildFilters(e){let t={};e.forEach(e=>{e.path&&e.pathImg&&(t[String(e.path)]=String(e.pathImg))});let n=[...new Set(e.map(e=>String(e.path||``)).filter(Boolean))];return[{key:`rarity`,labelKey:`catalog.filter.rarity`,options:[{val:``,labelKey:`catalog.all`},{val:`5`,label:R+`5`},{val:`4`,label:R+`4`},{val:`3`,label:R+`3`}]},{key:`path`,labelKey:`catalog.filter.path`,options:[{val:``,labelKey:`catalog.all`},...n.map(e=>({val:e,label:C(e),icon:t[e]}))]}]},renderCard(e,t){let n=`★`.repeat(Number(e.rarity)||5),r=String(e.path||``),i=String(e.skillName||``);return`<a class="nk-lc-card" href="${j(e.href)}" data-rarity="${j(e.rarity)}" data-name="${j(e.name)}" data-path="${j(r)}" title="${j(e.name)}" style="--i:${t}">
      <div class="nk-lc-card__img">
        ${L(e.currentRelease)}
        ${O(String(e.img||``),{className:`lc-avatar`,alt:e.name,loading:`lazy`})}
        <div class="nk-sk nk-sk--shimmer nk-lc-card__shimmer" aria-hidden="true"></div>
        ${e.pathImg?`<div class="nk-lc-card__badge">${O(String(e.pathImg),{alt:C(r)})}</div>`:``}
        <div class="nk-lc-card__info">
          <span class="nk-lc-card__name">${j(e.name)}</span>
          <span class="nk-lc-card__stars-row" aria-hidden="true">${n}</span>
          ${i?`<span class="nk-lc-card__skill" title="${j(i)}">${j(i)}</span>`:``}
        </div>
      </div>
    </a>`}},V={id:`relic`,titleKey:`catalog.relic.title`,subtitle:`RELICS`,searchKey:`catalog.relic.search`,gridClass:`nk-cat-grid nk-relic-grid`,async fetchData(){let[e,t]=await Promise.all([i(),F()]),n=[];for(let r of e){if(!r.name)continue;let e=(Array.isArray(r.require_num)?r.require_num:[]).includes(4)?`4`:`2`;n.push({id:String(r.id),name:r.name,currentRelease:I(r.release_version,t),href:`/relic/${r.id}`,img:ie(r.icon),set_type:e,set_tag:h(`relic.setPieces`,{n:e===`4`?4:2})})}return n.sort((e,t)=>Number(t.id)-Number(e.id)),n},filters:[{key:`set_type`,labelKey:`catalog.filter.setType`,options:[{val:``,labelKey:`catalog.all`},{val:`4`,labelKey:`catalog.option.set4Cavern`},{val:`2`,labelKey:`catalog.option.set2Planar`}]}],renderCard(e,t){let n=typeof e.set_tag==`string`?e.set_tag:``;return`<a class="nk-relic-card" href="${j(e.href)}" data-name="${j(e.name)}" data-set="${j(String(e.set_type))}" title="${j(e.name)}" style="--i:${t}">
      <div class="nk-relic-card__plate">
        ${L(e.currentRelease)}
        ${O(String(e.img||``),{className:`nk-relic-card__img`,alt:e.name,loading:`lazy`})}
        ${n?`<span class="nk-relic-card__tag">${j(n)}</span>`:``}
      </div>
      <div class="nk-relic-card__info">
        <span class="nk-relic-card__name">${j(e.name)}</span>
      </div>
    </a>`}},H={BOSS:`monster.rank.boss`,ELITE:`monster.rank.elite`,MINION:`monster.rank.minion`},U=e=>H[e]?h(H[e]):e,fe=[`Physical`,`Fire`,`Ice`,`Thunder`,`Wind`,`Quantum`,`Imaginary`],pe={id:`monster`,titleKey:`catalog.monster.title`,subtitle:`HOSTILE SPECIES`,searchKey:`catalog.monster.search`,gridClass:`nk-cat-grid nk-mob-grid`,virtualImgRatio:5/4,virtualMinColW:130,virtualInfoH:70,virtualMobileRowH:82,async fetchData(){let e=(await s()).filter(e=>e.name),t=new Map;for(let n of se(e).values())n.forEach((e,r)=>t.set(String(e.id),{index:r+1,count:n.length}));let n=[];for(let r of e){let e=r.type||``,i=r.weak||[],a=r.camp||``,o=i.map(e=>b(e)),s=t.get(String(r.id)),c=s?.count??1;n.push({id:String(r.id),name:r.name,href:`/monster/${r.id}`,img:ae(r.icon),type:e,typeLabel:U(e),weak:i,weakNames:o,camp:a,variantIndex:s?.index??1,variantCount:c,searchText:[...o,a].filter(Boolean).join(` `)})}return n},buildFilters(e){let t=[...new Set(e.map(e=>String(e.type||``)).filter(Boolean))],n=[...new Set(e.map(e=>String(e.camp||``)).filter(Boolean))].sort((e,t)=>e.localeCompare(t,`zh-Hans-CN`));return[{key:`type`,labelKey:`catalog.filter.category`,options:[{val:``,labelKey:`catalog.all`},...t.map(e=>({val:e,label:U(e)}))]},{key:`weak`,labelKey:`catalog.filter.weak`,options:[{val:``,labelKey:`catalog.all`},...fe.map(e=>({val:e,label:b(e),icon:k(e)}))]},{key:`camp`,labelKey:`catalog.filter.camp`,options:[{val:``,labelKey:`catalog.all`},...n.map(e=>({val:e,label:e}))]}]},renderCard(e,t){let n=String(e.type||``),r=String(e.typeLabel||``),i=e.weakNames??[],a=e.weak??[],o=String(e.camp||``),s=Number(e.variantCount)||1,c=Number(e.variantIndex)||1,l=s>1?h(`mob.badge.variant`,{i:c,n:s}):``,u=a.length?a.map((e,t)=>O(k(e),{alt:i[t]||e,loading:`lazy`})).join(``):`<span class="nk-mob-card__none">${j(h(`mob.noWeak`))}</span>`,d=[e.name,i.length?h(`mob.card.weak`,{list:i.join(`/`)}):h(`mob.noWeak`),r,o,l].filter(Boolean).join(` · `);return`<a class="nk-mob-card" data-type="${j(n)}" href="${j(e.href)}" data-name="${j(e.name)}" title="${j(d)}" style="--i:${t}">
      <span class="nk-mob-card__fig">
        ${O(String(e.img||``),{alt:e.name,loading:`lazy`})}
      </span>
      <span class="nk-mob-card__info">
        <span class="nk-mob-card__name">${j(e.name)}</span>
        <span class="nk-mob-card__weak">${u}${o?`<span class="nk-mob-card__camp">${j(o)}</span>`:``}</span>
        <span class="nk-mob-card__meta">
          <span class="nk-mob-card__type">${j(r||h(`common.unknown`))}</span>
          ${l?`<span class="nk-mob-card__var">${j(l)}</span>`:``}
        </span>
      </span>
    </a>`}},W=`<svg class="nk-cat-select__fb" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="18" height="8" rx="3" style="fill:var(--cw-fb-front)"/><rect x="3" y="13" width="18" height="8" rx="3" style="fill:var(--cw-fb-front);fill-opacity:.15;stroke:var(--cw-fb-front);stroke-opacity:.62" stroke-width="1.5"/></svg>`,G=`<svg class="nk-cat-select__fb" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="18" height="8" rx="3" style="fill:var(--cw-fb-back);fill-opacity:.15;stroke:var(--cw-fb-back);stroke-opacity:.62" stroke-width="1.5"/><rect x="3" y="13" width="18" height="8" rx="3" style="fill:var(--cw-fb-back)"/></svg>`,K=`<svg class="nk-cat-select__fb" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="18" height="8" rx="3" style="fill:var(--cw-fb-front)"/><rect x="3" y="13" width="18" height="8" rx="3" style="fill:var(--cw-fb-back)"/></svg>`,q={Front:W,Back:G,Both:K};function me(e,t=0){let n=String(e.id),r=e.avatar||w(n),i=Number(e.rarity)||0,a=e.front_back_type??`Both`,o=(e.charge_type||[]).map(e=>{let t=v(e);return t?h(t):e}).join(` · `),s=e.is_expert?`<span class="nk-crole-card__exp">${j(h(`catalog.filter.expert`))}</span>`:``,c=o?`<span class="nk-crole-card__charge" title="${j(o)}">${j(o)}</span>`:``,l=e.is_expert?`${e.name}${h(`catalog.filter.expert`)}`:e.name,u=a===`Both`?K:a===`Front`?W:a===`Back`?G:``,d=u?`<span class="nk-crole-card__fb">${u}</span>`:``,f=i>=1?`<span class="nk-crole-card__cost" title="${j(h(String(y(String(i)))))}"><b>${i}</b></span>`:``,p=(e.traits||[]).map(e=>`<span class="nk-crole-tcard-trait nk-crole-tcard-trait--${e.cat}">${O(oe(`gridfight-icon`,`${e.id}.webp`),{className:`nk-crole-tcard-trait__icon`,loading:`lazy`})}${j(e.name||`#${e.id}`)}</span>`).join(``);return`<a class="nk-crole-card" href="${j(e.href)}" data-id="${j(n)}" data-name="${j(e.name)}" data-rarity="${i}" style="--i:${t}">
      <div class="nk-crole-card__avatar">
        ${O(String(r),{alt:e.name,loading:`lazy`})}
        ${d}
        ${f}
        <span class="nk-crole-card__name"><span class="nk-crole-card__name-row" title="${j(l)}">${j(e.name)}${s}</span>${c}</span>
      </div>
      <div class="nk-crole-card__body">
        ${p?`<div class="nk-crole-card__traits">${p}</div>`:``}
      </div>
    </a>`}var J={id:`currency-role`,titleKey:`catalog.titleWithMode`,titleArgs:{mode:`catalog.currencyWar`,name:`nav.cwRole`},subtitle:`ROLES`,searchKey:`catalog.cwRole.search`,gridClass:`nk-cat-grid nk-crole-grid`,styles:[z,async()=>{await _(()=>import(`./currency-role-hero-rP2LuTT0.js`).then(e=>e.t),__vite__mapDeps([2,3,4])),await _(()=>import(`./currency-role-sections-m69qPDZD.js`).then(e=>e.t),__vite__mapDeps([5,3,6])),await _(()=>import(`./currency-role-gear-DiQgaJiP.js`).then(e=>e.t),__vite__mapDeps([7,3,8])),await _(()=>import(`./currency-role-skills-CgMROoZa.js`).then(e=>e.t),__vite__mapDeps([9,3,10]))}],async fetchData(){let{roles:e,season:n}=await l(),r=e.filter(e=>g(e,n)),i=p();return r.map(e=>{let n=e.traits||[],r=t(i,e.female_avatar_id)?e.female_avatar_id:e.avatar_id;return{id:String(e.id),name:e.name,href:`/currency/role/${e.id}`,avatar:w(r||e.id),avatar_id:String(r||e.id),rarity:e.rarity,front_back_type:e.front_back_type??`Both`,charge_type:e.charge_type,is_expert:e.is_expert,trait_list:e.trait_list,traits:n,trait_faction:n.filter(e=>e.cat===`faction`).map(e=>e.id),trait_combat:n.filter(e=>e.cat===`combat`).map(e=>e.id),trait_special:n.filter(e=>e.cat===`special`).map(e=>e.id),has_equipment:e.equipment_id!=null}})},buildFilters(e){let t=[],n=[...new Set(e.map(e=>Number(e.rarity)))].filter(e=>e>0).sort((e,t)=>t-e);n.length&&t.push({key:`rarity`,labelKey:`catalog.filter.rarity`,options:[{val:``,labelKey:`catalog.all`},...n.map(e=>y(String(e))?{val:String(e),label:R,labelKey:y(String(e))}:{val:String(e),label:`${R}${e}`})]});let r=t=>{let n=new Map;return e.forEach(e=>{(e.traits||[]).filter(e=>e.cat===t).forEach(e=>{n.has(e.id)||n.set(e.id,e.name||`#${e.id}`)})}),[...n.entries()].sort((e,t)=>e[0]-t[0])};for(let e of[`faction`,`combat`,`special`]){let n=r(e);n.length&&t.push({key:`trait_${e}`,labelKey:x(e),options:[{val:``,labelKey:`catalog.all`},...n.map(([e,t])=>({val:String(e),label:t,icon:re(e)}))]})}let i={Front:0,Back:1,Both:2},a=[...new Set(e.map(e=>String(e.front_back_type)).filter(Boolean))];a.length&&t.push({key:`front_back_type`,labelKey:`catalog.filter.position`,options:[{val:``,labelKey:`catalog.all`},...a.sort((e,t)=>(i[e]??99)-(i[t]??99)).map(e=>S(e)?{val:e,label:q[e]??``,labelKey:S(e)}:{val:e,label:`${q[e]??``}${e}`})]});let o=new Set;return e.forEach(e=>(Array.isArray(e.charge_type)?e.charge_type:[]).forEach(e=>o.add(e))),o.size&&t.push({key:`charge_type`,labelKey:`catalog.filter.chargeType`,options:[{val:``,labelKey:`catalog.all`},...[...o].sort().map(e=>v(e)?{val:e,labelKey:v(e)}:{val:e,label:e})]}),e.some(e=>e.is_expert)&&t.push({key:`is_expert`,labelKey:`catalog.filter.expert`,options:[{val:``,labelKey:`catalog.all`},{val:`true`,labelKey:`catalog.option.expertOnly`}]}),e.some(e=>e.has_equipment)&&t.push({key:`has_equipment`,labelKey:`catalog.filter.lightcone`,options:[{val:``,labelKey:`catalog.all`},{val:`true`,labelKey:`catalog.option.hasBackLightcone`}]}),t},renderCard:(e,t)=>me(e,t)},he={Basic:`var(--cw-rarity-3)`,Craftable:`var(--cw-rarity-4)`,Radiant:`var(--gold-400)`,Emblem:`var(--prop-hp)`,FateEquip:`var(--prop-hp)`,Hack:`var(--skill-passive)`,Crown:`var(--gold-300)`,Material:`var(--cw-rarity-1)`,TraitSpecial:`var(--cw-faction-core)`},ge={ExtraSpeedAddedRatio1:`var(--prop-hp)`,ExtraSpeedAddedRatio2:`var(--prop-hp)`,ExtraFrontPowerAddedRatio1:`var(--cw-special-core)`,ExtraBackPowerAddedRatio1:`var(--cw-combat-core)`,ExtraHPAddedRatio1:`var(--cw-rarity-2)`,ExtraHPAddedRatio2:`var(--cw-rarity-2)`,ExtraAllDamageTypeAddedRatio1:`var(--gold-400)`,ExtraAllDamageTypeAddedRatio4:`var(--gold-400)`,ExtraAllDamageTypeAddedRatio5:`var(--gold-400)`,ExtraCriticalChanceBase:`var(--diff-del)`,ExtraCriticalDamageBase:`var(--diff-del)`,ExtraBreakDamageAddedRatio:`var(--cw-faction-core)`,BreakDamageAddedRatioBase:`var(--cw-faction-core)`,StanceBreakAddedRatio:`var(--cw-faction-core)`,ExtraHealRatioBase:`var(--cw-rarity-2)`,ExtraHealAddedRatio:`var(--cw-rarity-2)`,ExtraShieldRatioBase:`var(--cw-rarity-3)`,ExtraShieldAddedRatio:`var(--cw-rarity-3)`,ExtraAllDamageReduce:`var(--cw-rarity-3)`,ExtraInitSP:`var(--gold-300)`,ExtraLuckChance:`var(--ctrait-multicolor)`,ExtraLuckDamage:`var(--ctrait-multicolor)`};function _e(e){return ge[e]||`var(--primary)`}function ve(e,t=0){let n=te(e.icon),r=(e.tags||[]).map(e=>`<span class="nk-cw-tag">${j(e.desc)}</span>`).join(``),i=e.category_name||``,a=he[e.category||``]||`var(--border2)`,o=e.props||[],s=o.length?`<div class="nk-cw-equip-stats">${o.map(e=>{let t=_e(e.property_type||e.name),n=M(e);return`<div class="nk-cw-equip-stat">
          <span class="nk-cw-equip-stat__dot" style="background:${t}"></span>
          <span class="nk-cw-equip-stat__name" title="${j(n)}">${j(n)}</span>
          <span class="nk-cw-equip-stat__val">${N(e.value)}</span>
        </div>`}).join(``)}</div>`:``,c=o.length?``:(e.desc||``).split(`\\n`)[0],l=c?`<div class="nk-cw-equip-desc">${j(c)}</div>`:``;return`<div class="nk-cw-card nk-cw-equip-card" style="--i:${t}" title="${j(e.name)}">
      <div class="nk-cw-equip-header">
        <div class="nk-cw-equip-icon" style="border-color:${a}">${O(n,{alt:e.name,loading:`lazy`})}</div>
        <div class="nk-cw-equip-title">
          <div class="nk-cw-equip-name">${j(e.name)}</div>
          ${i?`<div class="nk-cw-equip-cat">${j(i)}</div>`:``}
        </div>
      </div>
      ${r?`<div class="nk-cw-equip-tags">${r}</div>`:``}
      ${s}
      ${l}
    </div>`}var ye={id:`currency-equipment`,titleKey:`catalog.titleWithMode`,titleArgs:{mode:`catalog.currencyWar`,name:`nav.cwEquipment`},subtitle:`EQUIPMENT`,searchKey:`catalog.cwEquipment.search`,gridClass:`nk-cat-grid nk-cw-grid nk-cw-grid--wide`,skeleton:{variant:`row`},styles:[z],async fetchData(){let{items:e,season:t}=await u();return e.filter(e=>g(e,t)).map(e=>({id:String(e.id),name:e.name,icon:e.icon,desc:e.desc,category:e.category,category_name:e.category_name,tags:e.tags,tag:(e.tags||[]).map(e=>String(e.id)),props:e.props,priority:e.priority,cost:e.priority>=6?`6+`:String(e.priority),recommend_roles:e.recommend_roles}))},buildFilters(e){let t=[],n=[`1`,`2`,`3`,`4`,`5`,`6+`],r=new Set(e.map(e=>e.cost)),i=n.filter(e=>r.has(e));i.length>1&&t.push({key:`cost`,labelKey:`catalog.filter.cost`,options:[{val:``,labelKey:`catalog.all`},...i.map(e=>y(e)?{val:e,labelKey:y(e)}:{val:e,label:e})]});let a=new Map;e.forEach(e=>{let t=e.category,n=e.category_name;t&&n&&!a.has(t)&&a.set(t,n)}),a.size&&t.push({key:`category`,labelKey:`catalog.filter.category`,options:[{val:``,labelKey:`catalog.all`},...[...a.entries()].map(([e,t])=>({val:e,label:t}))]});let o=new Map;return e.forEach(e=>{(e.tags||[]).forEach(e=>{o.has(e.id)||o.set(e.id,e.desc)})}),o.size&&t.push({key:`tag`,labelKey:`catalog.filter.tag`,options:[{val:``,labelKey:`catalog.all`},...[...o.entries()].sort((e,t)=>e[0]-t[0]).map(([e,t])=>({val:String(e),label:t}))]}),t},renderCard:(e,t)=>ve(e,t)};function be(e,t=0){let n=E(e.icon),r=A(e.desc,e.params);return`<div class="nk-cw-card nk-cw-portal-card" style="--i:${t}" title="${j(e.name)}">
      <div class="nk-cw-card__icon">${O(n,{alt:e.name,loading:`lazy`})}</div>
      <div class="nk-cw-card__body">
        <div class="nk-cw-card__name">${j(e.name)}</div>
        <div class="nk-cw-card__desc">${r}</div>
      </div>
    </div>`}var xe={id:`currency-portal`,titleKey:`catalog.titleWithMode`,titleArgs:{mode:`catalog.currencyWar`,name:`nav.cwPortal`},subtitle:`PORTALS`,searchKey:`catalog.cwPortal.search`,gridClass:`nk-cat-grid nk-cw-grid nk-cw-grid--wide`,skeleton:{variant:`row`},styles:[z],async fetchData(){let{portals:e,season:t}=await c();return e.filter(e=>e.in_book&&g(e,t)).map(e=>({id:String(e.id),name:e.title,icon:e.icon,desc:e.desc,params:e.params}))},renderCard:(e,t)=>be(e,t)},Y={Silver:`catalog.quality.silver`,Gold:`catalog.quality.gold`,Prismatic:`catalog.quality.prismatic`},X=[`Silver`,`Gold`,`Prismatic`];function Se(e,t=0){let n=E(e.icon)||E(e.mini_icon),r=e.quality||``,i=Y[r]?h(Y[r]):r,a=A(e.desc,e.params);return`<div class="nk-cw-card nk-cw-augment-card" data-quality="${j(r)}" style="--i:${t}" title="${j(e.name)}">
      <div class="nk-cw-card__icon">${O(n,{alt:e.name,loading:`lazy`})}</div>
      <div class="nk-cw-card__body">
        <div class="nk-cw-card__name">${j(e.name)}</div>
        ${i?`<span class="nk-cw-tag nk-cw-tag--${r.toLowerCase()}">${j(i)}</span>`:``}
        <div class="nk-cw-card__desc">${a}</div>
      </div>
    </div>`}var Ce={id:`currency-augment`,titleKey:`catalog.titleWithMode`,titleArgs:{mode:`catalog.currencyWar`,name:`nav.cwAugment`},subtitle:`AUGMENTS`,searchKey:`catalog.cwAugment.search`,gridClass:`nk-cat-grid nk-cw-grid nk-cw-grid--wide`,skeleton:{variant:`row`},styles:[z],async fetchData(){let{augments:e,season:t}=await f();return e.filter(e=>g(e,t)).map(e=>({id:String(e.id),name:e.name,icon:e.icon,mini_icon:e.mini_icon,quality:e.quality,category_id:e.category_id,desc:e.desc,params:e.params,chapter_limit:e.chapter_limit}))},buildFilters(e){let t=[],n=[...new Set(e.map(e=>e.quality).filter(Boolean))].sort((e,t)=>X.indexOf(e)-X.indexOf(t));return n.length&&t.push({key:`quality`,labelKey:`catalog.filter.quality`,options:[{val:``,labelKey:`catalog.all`},...n.map(e=>Y[e]?{val:e,labelKey:Y[e]}:{val:e,label:e})]}),t},renderCard:(e,t)=>Se(e,t)},we=[`faction`,`combat`,`special`],Te={Silver:`silver`,Gold:`gold`,Multicolor:`multicolor`,Unique:`unique`};function Ee(e){let t=x(e);return t?h(t):e}function Z(e){return e?Te[e]??`base`:`base`}function De(e){if(!e)return h(`catalog.qualityBase`);let t=ee(e);return t?h(t):e}function Oe(e){return String(e||``).replace(/\\n/g,` `).replace(/\s+/g,` `).trim()}function ke(e,t=0){let n=T(e.icon),r=Oe(e.simple_desc);return`<a class="nk-cw-trait-card" href="${j(`/currency/trait/${e.id}`)}" data-id="${j(e.id)}" title="${j(e.name)}：${j(r)}" style="--i:${t}">
      <span class="nk-cw-trait-card__icon">${O(n,{loading:`lazy`})}</span>
      <span class="nk-cw-trait-card__body">
        <span class="nk-cw-trait-card__name">${j(e.name)}</span>
      </span>
    </a>`}function Ae(e){let t=[...e.member_props.map(e=>({prop:e,scope:h(`ctrait.scope.member`)})),...e.all_props.map(e=>({prop:e,scope:h(`cwRole.scopeAll`)}))];return t.length?`<div class="nk-cwtp__props">${t.map(({prop:e,scope:t})=>`<span class="nk-cwtp__prop"><i>${j(t)}</i><span>${j(M(e))}</span><b>+${j(N(e.value))}</b></span>`).join(``)}</div>`:``}function je(e){let t=e.desc?A(e.desc,e.params):``,n=e.buff_desc?A(e.buff_desc,e.buff_params||[]):``,r=t?``:Ae(e);return`${t?`<div class="nk-cwtp__tier-desc">${t}</div>`:``}${n?`<div class="nk-cwtp__tier-buff">${n}</div>`:``}${r}`}function Q(e,t=`people`){let n=h(t===`level`?`ctrait.levelActivation`:`catalog.activation`,{n:e.layer});return`<li class="nk-cwtp__tier" data-quality="${Z(e.quality)}">
      <span class="nk-cwtp__tier-node"><b>${e.layer}</b></span>
      <div class="nk-cwtp__tier-body">
        <div class="nk-cwtp__tier-head">
          <span class="nk-cwtp__tier-quality">${j(De(e.quality))}</span>
          <span class="nk-cwtp__tier-act">${j(n)}</span>
          <span class="nk-cwtp__tier-rule"></span>
        </div>
        ${je(e)}
      </div>
    </li>`}function Me(e){return e.length?`<div class="nk-cwtp__members">${e.map(e=>{let t=y(String(e.rarity)),n=t?h(t):``;return`<a class="nk-cwtp__member" href="${j(`/currency/role/${e.id}`)}" title="${j(e.name)}">
        <span class="nk-cwtp__member-avatar">${O(w(e.avatar_id||e.id),{loading:`lazy`})}</span>
        ${n?`<span class="nk-cwtp__member-cost">${j(n)}</span>`:``}
        <span class="nk-cwtp__member-name">${j(e.name)}</span>
      </a>`}).join(``)}</div>`:``}function Ne(e){let t=`nk-cwtp-rule`;return`<div class="nk-cwtp__rules">${e.map((e,n)=>`<input class="nk-cwtp__rule-radio" type="radio" name="${t}" id="${t}-${n}"${n===0?` checked`:``}>`).join(``)}<div class="nk-cwtp__rule-tabs">${e.map((e,n)=>`<label class="nk-cwtp__rule-tab" for="${t}-${n}">${j(e.name)}</label>`).join(``)}</div>${e.map(e=>{let t=A(e.rule_desc,e.rule_params),n=e.layers.map(e=>Q(e)).join(``);return`<section class="nk-cwtp__rule-panel" data-rule="${j(e.id)}">
        ${t?`<p class="nk-cwtp__rule-desc">${t}</p>`:``}
        <ol class="nk-cwtp__tiers nk-cwtp__tiers--rule">${n}</ol>
      </section>`}).join(``)}</div>`}function Pe(e){let t=e.cat||`special`,n=e.special||null,r=e.layers||[],i=e.remarks||[],a=e.members||[],o=String(e.id),s=j(`/currency/trait/${o}`),c=T(e.icon),l=(n?n.thresholds:r).map(e=>`<span class="nk-cwtp__threshold" data-quality="${Z(e.quality)}">${e.layer}</span>`).join(`<span class="nk-cwtp__threshold-sep">/</span>`),u=A(e.desc,e.base_params),d=A(e.simple_desc||e.desc,e.base_params),f=i.map(e=>`<p class="nk-cwtp__note nk-cwtp__full">${A(e.desc,e.params)}</p>`).join(``),p=i.map(e=>`<p class="nk-cwtp__note nk-cwtp__simple">${A(e.simple_desc,e.params)}</p>`).join(``);return`<article class="nk-cwtp" data-cat="${t}">
      <input id="nk-cwtp-mode" class="nk-cwtp__mode" type="checkbox">
      <header class="nk-cwtp__head">
        <span class="nk-cwtp__sigil">${O(c,{fetchpriority:`high`})}</span>
        <div class="nk-cwtp__ident">
          <div class="nk-cwtp__eyebrow">
            <span class="nk-cwtp__cat" data-cat="${t}">${j(Ee(t))}</span>
            <span class="nk-cwtp__rubric">№ ${j(o)}</span>
          </div>
          <h2 class="nk-cwtp__name"><a href="${s}" title="${j(h(`card.viewDetail`,{name:e.name}))}">${j(e.name)}<span class="nk-cwtp__name-arrow" aria-hidden="true">↗</span></a></h2>
          ${l?`<div class="nk-cwtp__thresholds" aria-hidden="true">${l}</div>`:``}
        </div>
        <label class="nk-cwtp__switch" for="nk-cwtp-mode" title="${j(h(`cwRole.simple`))}">
          <span class="nk-cwtp__switch-text">${j(h(`cwRole.simple`))}</span>
          <span class="nk-cwtp__switch-track"><span class="nk-cwtp__switch-knob"></span></span>
        </label>
      </header>
      <div class="nk-cwtp__body">
        <section class="nk-cwtp__sec">
          <h3 class="nk-cwtp__sec-title">${j(h(`ctrait.sec.effect`))}</h3>
          <div class="nk-cwtp__effect nk-cwtp__full">${u}</div>
          <div class="nk-cwtp__effect nk-cwtp__simple">${d}</div>
          ${f||p?`<div class="nk-cwtp__notes">${f}${p}</div>`:``}
        </section>

        ${n&&n.kind===`rules`?`<section class="nk-cwtp__sec">
          <h3 class="nk-cwtp__sec-title">${j(h(`ctrait.sec.rules`))}</h3>
          ${Ne(n.rules||[])}
        </section>`:r.length?`<section class="nk-cwtp__sec">
          <h3 class="nk-cwtp__sec-title">${j(h(`ctrait.sec.layers`))}</h3>
          <ol class="nk-cwtp__tiers">${r.map(e=>Q(e,n&&n.kind===`astropolis`?`level`:`people`)).join(``)}</ol>
        </section>`:``}

        ${a.length?`<section class="nk-cwtp__sec">
          <h3 class="nk-cwtp__sec-title">${j(h(`ctrait.sec.members`))}<span class="nk-cwtp__sec-note">${j(h(`ctrait.memberCount`,{n:a.length}))}</span></h3>
          ${Me(a)}
        </section>`:``}
      </div>
    </article>`}var Fe={id:`currency-trait`,titleKey:`catalog.titleWithMode`,titleArgs:{mode:`catalog.currencyWar`,name:`nav.cwTrait`},headless:!0,searchKey:`catalog.cwTrait.search`,gridClass:`nk-cw-trait-grid`,skeleton:{variant:`row`},styles:[z,ue],async fetchData(){let[{traits:e,season:t},{roles:n,season:r}]=await Promise.all([d(),l()]),i=e.filter(e=>g(e,t)),a=new Map;for(let e of n)if(g(e,r))for(let t of e.trait_list){let n=a.get(t),r={id:e.id,name:e.name,avatar_id:e.avatar_id,rarity:e.rarity};n?n.push(r):a.set(t,[r])}return i.map(e=>({id:String(e.id),name:e.name,href:`/currency/trait/${e.id}`,icon:e.icon,mini_icon:e.mini_icon,cat:e.cat,desc:e.desc,simple_desc:e.simple_desc,base_params:e.base_params,activation_type:e.activation_type,season_id:e.season_id,layers:e.layers,special:e.special??null,remarks:e.remarks,package:e.package,members:a.get(e.id)??[]}))},buildFilters(e){let t=new Set(e.map(e=>e.cat).filter(Boolean)),n=we.filter(e=>t.has(e)),r=[];return n.length&&r.push({key:`cat`,labelKey:`catalog.filter.category`,options:n.map(e=>({val:e,labelKey:x(e)}))}),r},split:{tabFilterKey:`cat`,tabGroupLabelKey:`nav.cwTrait`,railLabelKey:`nav.cwTrait`,renderDetail:e=>Pe(e)},renderCard:(e,t)=>ke(e,t)},Ie=e({CATALOG_PAGES:()=>$}),$={character:de,lightcone:B,relic:V,monster:pe,endgame:ce,"currency-role":J,"currency-equipment":ye,"currency-portal":xe,"currency-augment":Ce,"currency-trait":Fe};export{Ie as n,$ as t};