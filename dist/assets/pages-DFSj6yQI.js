import{t as e}from"./rolldown-runtime-DK3Fl9T5.js";import{E as t,H as n,N as r,R as i,S as a,T as o,a as s,i as c,k as l,r as u}from"./api-DUnfdVXY.js";import{_ as d}from"./index-DqyDFXiZ.js";import{E as f,F as p,G as m,M as h,O as g,U as _,_ as v,b as y,h as b,j as x,l as S,v as C,z as w}from"./image-Cqol_Fks.js";import{r as T}from"./format-W_10yEuv.js";import{n as E,t as D}from"./shared-MtgpYFsv.js";import{n as O}from"./monster-family-BJhAoM7l.js";import{r as k}from"./endgame-DEevjMiZ.js";import{t as A}from"./currency-role-CO2eOVj8.js";import{c as j,l as M}from"./currency-role-BLzEJgCn.js";import{t as N}from"./currency-trait-BzNB0KjC.js";var P={id:`character`,titleKey:`catalog.character.title`,subtitle:`CHARACTER INDEX`,searchKey:`catalog.character.search`,gridClass:`nk-idx-grid`,async fetchData(){let e=await a(),n=o(),r=[];for(let i of e){if(!i.name||t(i.id)&&l(i.id)!==n)continue;let e=i.element.toLowerCase(),a=i.path.toLowerCase(),o=String(i.id);r.push({id:o,name:i.name,href:`/character/${o}`,avatar:b(o),elemImg:v(e),pathImg:h(a),element:e,path:a,rarity:i.rarity})}return r.sort((e,t)=>{let n=Number(e.id)>=8e3;return n===Number(t.id)>=8e3?Number(t.id)-Number(e.id):n?1:-1}),r},buildFilters(e){let t={},n={};e.forEach(e=>{e.path&&e.pathImg&&(t[String(e.path)]=String(e.pathImg)),e.element&&e.elemImg&&(n[String(e.element)]=String(e.elemImg))});let r=[...new Set(e.map(e=>String(e.path||``)).filter(Boolean))],i=[...new Set(e.map(e=>String(e.element||``)).filter(Boolean))];return[{key:`path`,labelKey:`catalog.filter.path`,options:[{val:``,labelKey:`catalog.all`},...r.map(e=>({val:e,label:m(e),icon:t[e]}))]},{key:`element`,labelKey:`catalog.filter.element`,options:[{val:``,labelKey:`catalog.all`},...i.map(e=>({val:e,label:_(e),icon:n[e]}))]},{key:`rarity`,labelKey:`catalog.filter.rarity`,options:[{val:``,labelKey:`catalog.all`},{val:`5`,label:D+`5`},{val:`4`,label:D+`4`}]}]},renderCard(e,t){let n=`★`.repeat(Number(e.rarity)||5),r=String(e.element||``),i=String(e.path||``),a=S(String(e.avatar||``),{alt:e.name,loading:`lazy`});return`<a class="nk-idx-card" href="${p(e.href)}" data-rarity="${p(e.rarity)}" title="${p(e.name)}" style="--i:${t}">
    <span class="nk-idx-card__portrait">
      ${a}
    </span>
    <span class="nk-idx-card__body">
      <span class="nk-idx-card__name-row">
        <span class="nk-idx-card__name">${p(e.name)}</span>
      </span>
      <span class="nk-idx-card__stars-row" aria-hidden="true">${n}</span>
      <span class="nk-idx-card__meta">
        <span class="nk-idx-card__tag">
          ${e.elemImg?S(String(e.elemImg),{className:`nk-idx-card__icon`}):``}
          <span class="nk-idx-card__tag-text">${p(_(r))}</span>
        </span>
        <span class="nk-idx-card__tag">
          ${e.pathImg?S(String(e.pathImg),{className:`nk-idx-card__icon`}):``}
          <span class="nk-idx-card__tag-text">${p(m(i))}</span>
        </span>
      </span>
    </span>
  </a>`}},F={id:`lightcone`,titleKey:`catalog.lightcone.title`,subtitle:`LIGHT CONES`,searchKey:`catalog.lightcone.search`,gridClass:`nk-cat-grid nk-lc-grid`,async fetchData(){let e=await i(),t=[];for(let n of e){if(!n.name)continue;let e=(n.path||``).toLowerCase();t.push({id:String(n.id),name:n.name,href:`/lightcone/${n.id}`,img:g(String(n.id)),pathImg:h(e),path:e,rarity:n.rarity,skillName:n.skill_name})}return t.sort((e,t)=>{let n=Number(e.id),r=Number(t.id),i=+(n>=24e3),a=+(r>=24e3);return i===a?r-n:i-a}),t},buildFilters(e){let t={};e.forEach(e=>{e.path&&e.pathImg&&(t[String(e.path)]=String(e.pathImg))});let n=[...new Set(e.map(e=>String(e.path||``)).filter(Boolean))];return[{key:`rarity`,labelKey:`catalog.filter.rarity`,options:[{val:``,labelKey:`catalog.all`},{val:`5`,label:D+`5`},{val:`4`,label:D+`4`},{val:`3`,label:D+`3`}]},{key:`path`,labelKey:`catalog.filter.path`,options:[{val:``,labelKey:`catalog.all`},...n.map(e=>({val:e,label:m(e),icon:t[e]}))]}]},renderCard(e,t){let n=`★`.repeat(Number(e.rarity)||5),r=String(e.path||``),i=String(e.skillName||``);return`<a class="nk-lc-card" href="${p(e.href)}" data-rarity="${p(e.rarity)}" data-name="${p(e.name)}" data-path="${p(r)}" title="${p(e.name)}" style="--i:${t}">
      <div class="nk-lc-card__img">
        ${S(String(e.img||``),{className:`lc-avatar`,alt:e.name,loading:`lazy`})}
        <div class="nk-sk nk-sk--shimmer nk-lc-card__shimmer" aria-hidden="true"></div>
        ${e.pathImg?`<div class="nk-lc-card__badge">${S(String(e.pathImg),{alt:m(r)})}</div>`:``}
        <div class="nk-lc-card__info">
          <span class="nk-lc-card__name">${p(e.name)}</span>
          <span class="nk-lc-card__stars-row" aria-hidden="true">${n}</span>
          ${i?`<span class="nk-lc-card__skill" title="${p(i)}">${p(i)}</span>`:``}
        </div>
      </div>
    </a>`}},I={id:`relic`,titleKey:`catalog.relic.title`,subtitle:`RELICS`,searchKey:`catalog.relic.search`,gridClass:`nk-cat-grid nk-relic-grid`,async fetchData(){let e=await r(),t=[];for(let n of e){if(!n.name)continue;let e=(Array.isArray(n.require_num)?n.require_num:[]).includes(4)?`4`:`2`;t.push({id:String(n.id),name:n.name,href:`/relic/${n.id}`,img:f(n.icon),set_type:e,set_tag:d(`relic.setPieces`,{n:e===`4`?4:2})})}return t.sort((e,t)=>Number(t.id)-Number(e.id)),t},filters:[{key:`set_type`,labelKey:`catalog.filter.setType`,options:[{val:``,labelKey:`catalog.all`},{val:`4`,labelKey:`catalog.option.set4Cavern`},{val:`2`,labelKey:`catalog.option.set2Planar`}]}],renderCard(e,t){let n=typeof e.set_tag==`string`?e.set_tag:``;return`<a class="nk-relic-card" href="${p(e.href)}" data-name="${p(e.name)}" data-set="${p(String(e.set_type))}" title="${p(e.name)}" style="--i:${t}">
      <div class="nk-relic-card__plate">
        ${S(String(e.img||``),{className:`nk-relic-card__img`,alt:e.name,loading:`lazy`})}
        ${n?`<span class="nk-relic-card__tag">${p(n)}</span>`:``}
      </div>
      <div class="nk-relic-card__info">
        <span class="nk-relic-card__name">${p(e.name)}</span>
      </div>
    </a>`}},L={BOSS:`monster.rank.boss`,ELITE:`monster.rank.elite`,MINION:`monster.rank.minion`},R=e=>L[e]?d(L[e]):e,z=[`Physical`,`Fire`,`Ice`,`Thunder`,`Wind`,`Quantum`,`Imaginary`],B={id:`monster`,titleKey:`catalog.monster.title`,subtitle:`HOSTILE SPECIES`,searchKey:`catalog.monster.search`,gridClass:`nk-cat-grid nk-mob-grid`,virtualImgRatio:5/4,virtualMinColW:130,virtualInfoH:70,virtualMobileRowH:82,async fetchData(){let e=(await n()).filter(e=>e.name),t=new Map;for(let n of O(e).values())n.forEach((e,r)=>t.set(String(e.id),{index:r+1,count:n.length}));let r=[];for(let n of e){let e=n.type||``,i=n.weak||[],a=n.camp||``,o=i.map(e=>_(e)),s=t.get(String(n.id)),c=s?.count??1;r.push({id:String(n.id),name:n.name,href:`/monster/${n.id}`,img:x(n.icon),type:e,typeLabel:R(e),weak:i,weakNames:o,camp:a,variantIndex:s?.index??1,variantCount:c,searchText:[...o,a].filter(Boolean).join(` `)})}return r},buildFilters(e){let t=[...new Set(e.map(e=>String(e.type||``)).filter(Boolean))],n=[...new Set(e.map(e=>String(e.camp||``)).filter(Boolean))].sort((e,t)=>e.localeCompare(t,`zh-Hans-CN`));return[{key:`type`,labelKey:`catalog.filter.category`,options:[{val:``,labelKey:`catalog.all`},...t.map(e=>({val:e,label:R(e)}))]},{key:`weak`,labelKey:`catalog.filter.weak`,options:[{val:``,labelKey:`catalog.all`},...z.map(e=>({val:e,label:_(e),icon:v(e)}))]},{key:`camp`,labelKey:`catalog.filter.camp`,options:[{val:``,labelKey:`catalog.all`},...n.map(e=>({val:e,label:e}))]}]},renderCard(e,t){let n=String(e.type||``),r=String(e.typeLabel||``),i=e.weakNames??[],a=e.weak??[],o=String(e.camp||``),s=Number(e.variantCount)||1,c=Number(e.variantIndex)||1,l=s>1?d(`mob.badge.variant`,{i:c,n:s}):``,u=a.length?a.map((e,t)=>S(v(e),{alt:i[t]||e,loading:`lazy`})).join(``):`<span class="nk-mob-card__none">${p(d(`mob.noWeak`))}</span>`,f=[e.name,i.length?d(`mob.card.weak`,{list:i.join(`/`)}):d(`mob.noWeak`),r,o,l].filter(Boolean).join(` · `);return`<a class="nk-mob-card" data-type="${p(n)}" href="${p(e.href)}" data-name="${p(e.name)}" title="${p(f)}" style="--i:${t}">
      <span class="nk-mob-card__fig">
        ${S(String(e.img||``),{alt:e.name,loading:`lazy`})}
      </span>
      <span class="nk-mob-card__info">
        <span class="nk-mob-card__name">${p(e.name)}</span>
        <span class="nk-mob-card__weak">${u}${o?`<span class="nk-mob-card__camp">${p(o)}</span>`:``}</span>
        <span class="nk-mob-card__meta">
          <span class="nk-mob-card__type">${p(r||d(`common.unknown`))}</span>
          ${l?`<span class="nk-mob-card__var">${p(l)}</span>`:``}
        </span>
      </span>
    </a>`}},V={Basic:`var(--cw-rarity-3)`,Craftable:`var(--cw-rarity-4)`,Radiant:`var(--gold-400)`,Emblem:`var(--prop-hp)`,FateEquip:`var(--prop-hp)`,Hack:`var(--skill-passive)`,Crown:`var(--gold-300)`,Material:`var(--cw-rarity-1)`,TraitSpecial:`var(--cw-faction-core)`},H={ExtraSpeedAddedRatio1:`var(--prop-hp)`,ExtraSpeedAddedRatio2:`var(--prop-hp)`,ExtraFrontPowerAddedRatio1:`var(--cw-special-core)`,ExtraBackPowerAddedRatio1:`var(--cw-combat-core)`,ExtraHPAddedRatio1:`var(--cw-rarity-2)`,ExtraHPAddedRatio2:`var(--cw-rarity-2)`,ExtraAllDamageTypeAddedRatio1:`var(--gold-400)`,ExtraAllDamageTypeAddedRatio4:`var(--gold-400)`,ExtraAllDamageTypeAddedRatio5:`var(--gold-400)`,ExtraCriticalChanceBase:`var(--diff-del)`,ExtraCriticalDamageBase:`var(--diff-del)`,ExtraBreakDamageAddedRatio:`var(--cw-faction-core)`,BreakDamageAddedRatioBase:`var(--cw-faction-core)`,StanceBreakAddedRatio:`var(--cw-faction-core)`,ExtraHealRatioBase:`var(--cw-rarity-2)`,ExtraHealAddedRatio:`var(--cw-rarity-2)`,ExtraShieldRatioBase:`var(--cw-rarity-3)`,ExtraShieldAddedRatio:`var(--cw-rarity-3)`,ExtraAllDamageReduce:`var(--cw-rarity-3)`,ExtraInitSP:`var(--gold-300)`,ExtraLuckChance:`var(--ctrait-multicolor)`,ExtraLuckDamage:`var(--ctrait-multicolor)`};function U(e){return H[e]||`var(--primary)`}function W(e,t=0){let n=C(e.icon),r=(e.tags||[]).map(e=>`<span class="nk-cw-tag">${p(e.desc)}</span>`).join(``),i=e.category_name||``,a=V[e.category||``]||`var(--border2)`,o=e.props||[],s=o.length?`<div class="nk-cw-equip-stats">${o.map(e=>{let t=U(e.property_type||e.name),n=j(e);return`<div class="nk-cw-equip-stat">
          <span class="nk-cw-equip-stat__dot" style="background:${t}"></span>
          <span class="nk-cw-equip-stat__name" title="${p(n)}">${p(n)}</span>
          <span class="nk-cw-equip-stat__val">${M(e.value)}</span>
        </div>`}).join(``)}</div>`:``,c=o.length?``:(e.desc||``).split(`\\n`)[0],l=c?`<div class="nk-cw-equip-desc">${p(c)}</div>`:``;return`<div class="nk-cw-card nk-cw-equip-card" style="--i:${t}" title="${p(e.name)}">
      <div class="nk-cw-equip-header">
        <div class="nk-cw-equip-icon" style="border-color:${a}">${S(n,{alt:e.name,loading:`lazy`})}</div>
        <div class="nk-cw-equip-title">
          <div class="nk-cw-equip-name">${p(e.name)}</div>
          ${i?`<div class="nk-cw-equip-cat">${p(i)}</div>`:``}
        </div>
      </div>
      ${r?`<div class="nk-cw-equip-tags">${r}</div>`:``}
      ${s}
      ${l}
    </div>`}var G={id:`currency-equipment`,titleKey:`catalog.titleWithMode`,titleArgs:{mode:`catalog.currencyWar`,name:`nav.cwEquipment`},subtitle:`EQUIPMENT`,searchKey:`catalog.cwEquipment.search`,gridClass:`nk-cat-grid nk-cw-grid nk-cw-grid--wide`,skeleton:{variant:`row`},styles:[E],async fetchData(e){let{items:t,season:n}=await c(),r=e?.cwSeason??n?.id??null;return(r==null?t:t.filter(e=>(e.season_ids??[]).includes(r))).map(e=>({id:String(e.id),name:e.name,icon:e.icon,desc:e.desc,category:e.category,category_name:e.category_name,tags:e.tags,tag:(e.tags||[]).map(e=>String(e.id)),props:e.props,priority:e.priority,cost:e.priority>=6?`6+`:String(e.priority),recommend_roles:e.recommend_roles}))},buildFilters(e){let t=[],n=[`1`,`2`,`3`,`4`,`5`,`6+`],r=new Set(e.map(e=>e.cost)),i=n.filter(e=>r.has(e));i.length>1&&t.push({key:`cost`,labelKey:`catalog.filter.cost`,options:[{val:``,labelKey:`catalog.all`},...i.map(e=>w(e)?{val:e,labelKey:w(e)}:{val:e,label:e})]});let a=new Map;e.forEach(e=>{let t=e.category,n=e.category_name;t&&n&&!a.has(t)&&a.set(t,n)}),a.size&&t.push({key:`category`,labelKey:`catalog.filter.category`,options:[{val:``,labelKey:`catalog.all`},...[...a.entries()].map(([e,t])=>({val:e,label:t}))]});let o=new Map;return e.forEach(e=>{(e.tags||[]).forEach(e=>{o.has(e.id)||o.set(e.id,e.desc)})}),o.size&&t.push({key:`tag`,labelKey:`catalog.filter.tag`,options:[{val:``,labelKey:`catalog.all`},...[...o.entries()].sort((e,t)=>e[0]-t[0]).map(([e,t])=>({val:String(e),label:t}))]}),t},renderCard:(e,t)=>W(e,t)};function K(e,t=0){let n=y(e.icon),r=T(e.desc,e.params);return`<div class="nk-cw-card nk-cw-portal-card" style="--i:${t}" title="${p(e.name)}">
      <div class="nk-cw-card__icon">${S(n,{alt:e.name,loading:`lazy`})}</div>
      <div class="nk-cw-card__body">
        <div class="nk-cw-card__name">${p(e.name)}</div>
        <div class="nk-cw-card__desc">${r}</div>
      </div>
    </div>`}var q={id:`currency-portal`,titleKey:`catalog.titleWithMode`,titleArgs:{mode:`catalog.currencyWar`,name:`nav.cwPortal`},subtitle:`PORTALS`,searchKey:`catalog.cwPortal.search`,gridClass:`nk-cat-grid nk-cw-grid nk-cw-grid--wide`,skeleton:{variant:`row`},styles:[E],async fetchData(e){let{portals:t,season:n}=await s(),r=e?.cwSeason??n?.id??null;return t.filter(e=>e.in_book).filter(e=>r==null||e.season_id===r).map(e=>({id:String(e.id),name:e.title,icon:e.icon,desc:e.desc,params:e.params}))},renderCard:(e,t)=>K(e,t)},J={Silver:`catalog.quality.silver`,Gold:`catalog.quality.gold`,Prismatic:`catalog.quality.prismatic`},Y=[`Silver`,`Gold`,`Prismatic`];function X(e,t=0){let n=y(e.icon)||y(e.mini_icon),r=e.quality||``,i=J[r]?d(J[r]):r,a=T(e.desc,e.params);return`<div class="nk-cw-card nk-cw-augment-card" data-quality="${p(r)}" style="--i:${t}" title="${p(e.name)}">
      <div class="nk-cw-card__icon">${S(n,{alt:e.name,loading:`lazy`})}</div>
      <div class="nk-cw-card__body">
        <div class="nk-cw-card__name">${p(e.name)}</div>
        ${i?`<span class="nk-cw-tag nk-cw-tag--${r.toLowerCase()}">${p(i)}</span>`:``}
        <div class="nk-cw-card__desc">${a}</div>
      </div>
    </div>`}var Z={id:`currency-augment`,titleKey:`catalog.titleWithMode`,titleArgs:{mode:`catalog.currencyWar`,name:`nav.cwAugment`},subtitle:`AUGMENTS`,searchKey:`catalog.cwAugment.search`,gridClass:`nk-cat-grid nk-cw-grid nk-cw-grid--wide`,skeleton:{variant:`row`},styles:[E],async fetchData(e){let{augments:t,season:n}=await u(),r=e?.cwSeason??n?.id??null;return(r==null?t:t.filter(e=>e.season_id===r)).map(e=>({id:String(e.id),name:e.name,icon:e.icon,mini_icon:e.mini_icon,quality:e.quality,category_id:e.category_id,desc:e.desc,params:e.params,chapter_limit:e.chapter_limit}))},buildFilters(e){let t=[],n=[...new Set(e.map(e=>e.quality).filter(Boolean))].sort((e,t)=>Y.indexOf(e)-Y.indexOf(t));return n.length&&t.push({key:`quality`,labelKey:`catalog.filter.quality`,options:[{val:``,labelKey:`catalog.all`},...n.map(e=>J[e]?{val:e,labelKey:J[e]}:{val:e,label:e})]}),t},renderCard:(e,t)=>X(e,t)},Q=e({CATALOG_PAGES:()=>$}),$={character:P,lightcone:F,relic:I,monster:B,endgame:k,"currency-role":A,"currency-equipment":G,"currency-portal":q,"currency-augment":Z,"currency-trait":N};export{Q as n,$ as t};