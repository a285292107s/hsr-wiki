import{t as e}from"./rolldown-runtime-DK3Fl9T5.js";import{c as t,u as n}from"./api-DUnfdVXY.js";import{_ as r}from"./index-DqyDFXiZ.js";import{F as i,H as a,V as o,h as s,l as c,w as l,z as u}from"./image-Cqol_Fks.js";import{r as d}from"./format-W_10yEuv.js";import{n as f,r as p}from"./shared-MtgpYFsv.js";import{c as m,l as h}from"./currency-role-BLzEJgCn.js";var g=e({currencyTraitPage:()=>A}),_=[`faction`,`combat`,`special`],v={Silver:`silver`,Gold:`gold`,Multicolor:`multicolor`,Unique:`unique`};function y(e){let t=o(e);return t?r(t):e}function b(e){return e?v[e]??`base`:`base`}function x(e){if(!e)return r(`catalog.qualityBase`);let t=a(e);return t?r(t):e}function S(e){return String(e||``).replace(/\\n/g,` `).replace(/\s+/g,` `).trim()}function C(e,t=0){let n=l(e.icon),r=S(e.simple_desc);return`<a class="nk-cw-trait-card" href="${i(`/currency/trait/${e.id}`)}" data-id="${i(e.id)}" title="${i(e.name)}：${i(r)}" style="--i:${t}">
      <span class="nk-cw-trait-card__icon">${c(n,{loading:`lazy`})}</span>
      <span class="nk-cw-trait-card__body">
        <span class="nk-cw-trait-card__name">${i(e.name)}</span>
      </span>
    </a>`}function w(e){let t=[...e.member_props.map(e=>({prop:e,scope:r(`ctrait.scope.member`)})),...e.all_props.map(e=>({prop:e,scope:r(`cwRole.scopeAll`)}))];return t.length?`<div class="nk-cwtp__props">${t.map(({prop:e,scope:t})=>`<span class="nk-cwtp__prop"><i>${i(t)}</i><span>${i(m(e))}</span><b>+${i(h(e.value))}</b></span>`).join(``)}</div>`:``}function T(e){let t=e.desc?d(e.desc,e.params):``,n=e.buff_desc?d(e.buff_desc,e.buff_params||[]):``,r=t?``:w(e);return`${t?`<div class="nk-cwtp__tier-desc">${t}</div>`:``}${n?`<div class="nk-cwtp__tier-buff">${n}</div>`:``}${r}`}function E(e,t=`people`){let n=r(t===`level`?`ctrait.levelActivation`:`catalog.activation`,{n:e.layer});return`<li class="nk-cwtp__tier" data-quality="${b(e.quality)}">
      <span class="nk-cwtp__tier-node"><b>${e.layer}</b></span>
      <div class="nk-cwtp__tier-body">
        <div class="nk-cwtp__tier-head">
          <span class="nk-cwtp__tier-quality">${i(x(e.quality))}</span>
          <span class="nk-cwtp__tier-act">${i(n)}</span>
          <span class="nk-cwtp__tier-rule"></span>
        </div>
        ${T(e)}
      </div>
    </li>`}function D(e){return e.length?`<div class="nk-cwtp__members">${e.map(e=>{let t=u(String(e.rarity)),n=t?r(t):``;return`<a class="nk-cwtp__member" href="${i(`/currency/role/${e.id}`)}" title="${i(e.name)}">
        <span class="nk-cwtp__member-avatar">${c(s(e.avatar_id||e.id),{loading:`lazy`})}</span>
        ${n?`<span class="nk-cwtp__member-cost">${i(n)}</span>`:``}
        <span class="nk-cwtp__member-name">${i(e.name)}</span>
      </a>`}).join(``)}</div>`:``}function O(e){let t=`nk-cwtp-rule`;return`<div class="nk-cwtp__rules">${e.map((e,n)=>`<input class="nk-cwtp__rule-radio" type="radio" name="${t}" id="${t}-${n}"${n===0?` checked`:``}>`).join(``)}<div class="nk-cwtp__rule-tabs">${e.map((e,n)=>`<label class="nk-cwtp__rule-tab" for="${t}-${n}">${i(e.name)}</label>`).join(``)}</div>${e.map(e=>{let t=d(e.rule_desc,e.rule_params),n=e.layers.map(e=>E(e)).join(``);return`<section class="nk-cwtp__rule-panel" data-rule="${i(e.id)}">
        ${t?`<p class="nk-cwtp__rule-desc">${t}</p>`:``}
        <ol class="nk-cwtp__tiers nk-cwtp__tiers--rule">${n}</ol>
      </section>`}).join(``)}</div>`}function k(e){let t=e.cat||`special`,n=e.special||null,a=e.layers||[],o=e.remarks||[],s=e.members||[],u=String(e.id),f=i(`/currency/trait/${u}`),p=l(e.icon),m=(n?n.thresholds:a).map(e=>`<span class="nk-cwtp__threshold" data-quality="${b(e.quality)}">${e.layer}</span>`).join(`<span class="nk-cwtp__threshold-sep">/</span>`),h=d(e.desc,e.base_params),g=d(e.simple_desc||e.desc,e.base_params),_=o.map(e=>`<p class="nk-cwtp__note nk-cwtp__full">${d(e.desc,e.params)}</p>`).join(``),v=o.map(e=>`<p class="nk-cwtp__note nk-cwtp__simple">${d(e.simple_desc,e.params)}</p>`).join(``);return`<article class="nk-cwtp" data-cat="${t}">
      <input id="nk-cwtp-mode" class="nk-cwtp__mode" type="checkbox">
      <header class="nk-cwtp__head">
        <span class="nk-cwtp__sigil">${c(p,{fetchpriority:`high`})}</span>
        <div class="nk-cwtp__ident">
          <div class="nk-cwtp__eyebrow">
            <span class="nk-cwtp__cat" data-cat="${t}">${i(y(t))}</span>
            <span class="nk-cwtp__rubric">№ ${i(u)}</span>
          </div>
          <h2 class="nk-cwtp__name"><a href="${f}" title="${i(r(`card.viewDetail`,{name:e.name}))}">${i(e.name)}<span class="nk-cwtp__name-arrow" aria-hidden="true">↗</span></a></h2>
          ${m?`<div class="nk-cwtp__thresholds" aria-hidden="true">${m}</div>`:``}
        </div>
        <label class="nk-cwtp__switch" for="nk-cwtp-mode" title="${i(r(`cwRole.simple`))}">
          <span class="nk-cwtp__switch-text">${i(r(`cwRole.simple`))}</span>
          <span class="nk-cwtp__switch-track"><span class="nk-cwtp__switch-knob"></span></span>
        </label>
      </header>
      <div class="nk-cwtp__body">
        <section class="nk-cwtp__sec">
          <h3 class="nk-cwtp__sec-title">${i(r(`ctrait.sec.effect`))}</h3>
          <div class="nk-cwtp__effect nk-cwtp__full">${h}</div>
          <div class="nk-cwtp__effect nk-cwtp__simple">${g}</div>
          ${_||v?`<div class="nk-cwtp__notes">${_}${v}</div>`:``}
        </section>

        ${n&&n.kind===`rules`?`<section class="nk-cwtp__sec">
          <h3 class="nk-cwtp__sec-title">${i(r(`ctrait.sec.rules`))}</h3>
          ${O(n.rules||[])}
        </section>`:a.length?`<section class="nk-cwtp__sec">
          <h3 class="nk-cwtp__sec-title">${i(r(`ctrait.sec.layers`))}</h3>
          <ol class="nk-cwtp__tiers">${a.map(e=>E(e,n&&n.kind===`astropolis`?`level`:`people`)).join(``)}</ol>
        </section>`:``}

        ${s.length?`<section class="nk-cwtp__sec">
          <h3 class="nk-cwtp__sec-title">${i(r(`ctrait.sec.members`))}<span class="nk-cwtp__sec-note">${i(r(`ctrait.memberCount`,{n:s.length}))}</span></h3>
          ${D(s)}
        </section>`:``}
      </div>
    </article>`}var A={id:`currency-trait`,titleKey:`catalog.titleWithMode`,titleArgs:{mode:`catalog.currencyWar`,name:`nav.cwTrait`},headless:!0,searchKey:`catalog.cwTrait.search`,gridClass:`nk-cw-trait-grid`,skeleton:{variant:`row`},styles:[f,p],async fetchData(e){let[{traits:r,season:i},{roles:a}]=await Promise.all([n(),t()]),o=e?.cwSeason??i?.id??null,s=o==null?r:r.filter(e=>e.season_id===o),c=new Map;for(let e of a)for(let t of e.trait_list){let n=c.get(t),r={id:e.id,name:e.name,avatar_id:e.avatar_id,rarity:e.rarity};n?n.push(r):c.set(t,[r])}return s.map(e=>({id:String(e.id),name:e.name,href:`/currency/trait/${e.id}`,icon:e.icon,mini_icon:e.mini_icon,cat:e.cat,desc:e.desc,simple_desc:e.simple_desc,base_params:e.base_params,activation_type:e.activation_type,season_id:e.season_id,layers:e.layers,special:e.special??null,remarks:e.remarks,package:e.package,members:c.get(e.id)??[]}))},buildFilters(e){let t=new Set(e.map(e=>e.cat).filter(Boolean)),n=_.filter(e=>t.has(e)),r=[];return n.length&&r.push({key:`cat`,labelKey:`catalog.filter.category`,options:n.map(e=>({val:e,labelKey:o(e)}))}),r},split:{tabFilterKey:`cat`,tabGroupLabelKey:`nav.cwTrait`,railLabelKey:`nav.cwTrait`,renderDetail:e=>k(e)},renderCard:(e,t)=>C(e,t)};export{g as n,A as t};