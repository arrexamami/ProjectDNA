const NAV = [
  ["dashboard","◈","داشبورد"],
  ["import","＋","وارد کردن پروژه"],
  ["overview","◫","نمای کلی"],
  ["architecture","⌘","نقشه معماری"],
  ["languages","‹›","هوش زبان‌ها"],
  ["quality","✓","کیفیت کد"],
  ["security","◆","بازرس امنیت"],
  ["dependencies","≋","وابستگی‌ها"],
  ["assistant","✦","دستیار هوشمند"],
  ["health","◉","گزارش سلامت"],
  ["roadmap","↗","نقشه راه"],
  ["history","◷","تاریخچه تحلیل"],
  ["comparison","⇄","مقایسه پروژه‌ها"],
  ["settings","⚙","تنظیمات"],
  ["about","ⓘ","درباره ProjectDNA"],
];

let projects = [];
let currentProject = null;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}

async function api(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "خطا در ارتباط با سرور");
  return data;
}

function toast(message) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function nav() {
  document.getElementById("main-nav").innerHTML = NAV.map(([page, icon, label]) =>
    `<a class="nav-item" href="/${page}" data-page="${page}"><span class="nav-icon">${icon}</span><span class="nav-label">${label}</span></a>`
  ).join("");
}

function pageShell(title, subtitle, action = "") {
  return `<div class="page-head"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
}

async function loadProjects() {
  projects = await api("/api/projects");
  if (!currentProject && projects.length) {
    currentProject = await api(`/api/projects/${projects[0].id}`);
  }
}

function selectedProjectOptions() {
  return projects.map(p => `<option value="${p.id}" ${currentProject?.id === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("");
}

function metric(label, value, foot, icon) {
  return `<div class="card metric"><div class="metric-label">${label}</div><div class="metric-value">${value}</div><div class="metric-foot">${foot}</div><div class="metric-icon">${icon}</div></div>`;
}

async function renderDashboard() {
  await loadProjects();
  let cards = "";
  if (currentProject) {
    const a = currentProject.analysis;
    cards = `<div class="grid grid-4">
      ${metric("امتیاز سلامت", a.health_score, "از 100 امتیاز","◉")}
      ${metric("کل فایل‌ها", a.file_count, `${a.code_lines.toLocaleString()} خط کد`,"≡")}
      ${metric("وابستگی‌ها", a.dependency_count, "شناسایی مستقیم","⌁")}
      ${metric("یافته‌های امنیتی", a.security.finding_count, a.security.score >= 80 ? "وضعیت مناسب" : "نیاز به بررسی","◆")}
    </div>`;
  }
  return `${pageShell("داشبورد", "نمای کلی وضعیت پروژه‌ها و شاخص‌های تحلیل")}
  ${cards || `<div class="empty card"><div><strong>هنوز پروژه‌ای وارد نشده است</strong><a class="btn" href="/import">شروع وارد کردن پروژه</a></div></div>`}
  ${currentProject ? `<div class="grid grid-2" style="margin-top:16px">
    <div class="card"><div class="card-head"><h2>توزیع زبان‌ها</h2><small>بر اساس تعداد فایل</small></div><div class="chart-wrap"><canvas id="languageChart"></canvas></div></div>
    <div class="card health-layout"><div><div class="health-ring" style="--score:${currentProject.analysis.health_score}%"><span>${currentProject.analysis.health_score}</span></div></div><div><h2>گزارش سلامت پروژه</h2><p style="color:var(--muted);line-height:1.8;font-size:13px">پروژه <b>${esc(currentProject.name)}</b> با امتیاز ${currentProject.analysis.health_score} در سطح <b>${currentProject.analysis.health_score >= 75 ? "خوب" : "نیازمند بهبود"}</b> قرار دارد.</p><a class="btn secondary" href="/health">مشاهده جزئیات</a></div></div>
  </div>` : ""}`;
}

function renderImport() {
  return `${pageShell("وارد کردن پروژه", "فایل ZIP یا مخزن عمومی GitHub را تحلیل کنید")}
  <div class="grid grid-2">
    <div class="card"><div class="card-head"><h2>وارد کردن مخزن GitHub</h2><small>فقط مخازن عمومی</small></div>
      <form id="github-form" class="form-grid" style="grid-template-columns:1fr auto;align-items:end">
        <div class="field"><label>آدرس مخزن</label><input name="url" placeholder="https://github.com/owner/project" required></div>
        <button class="btn">تحلیل مخزن</button>
      </form>
    </div>
    <div class="card"><div class="card-head"><h2>بارگذاری فایل ZIP</h2><small>حداکثر 100 مگابایت</small></div>
      <label class="dropzone" id="dropzone"><input id="zip-file" type="file" accept=".zip,application/zip" hidden><div><div class="drop-icon">⇧</div><b>برای انتخاب فایل کلیک کنید</b><p style="color:var(--muted);font-size:12px">فایل ZIP پروژه را اینجا رها کنید</p></div></label>
    </div>
  </div>
  <div class="card" style="margin-top:16px"><div class="card-head"><h2>پروژه‌های اخیر</h2></div><div id="recent-table"></div></div>`;
}

function projectPicker() {
  return `<select id="project-picker" onchange="selectProject(this.value)" class="field-select">${selectedProjectOptions()}</select>`;
}

async function renderOverview() {
  if (!projects.length) await loadProjects();
  if (!currentProject) return pageShell("نمای کلی", "ابتدا یک پروژه وارد کنید") + `<div class="empty card"><a class="btn" href="/import">وارد کردن پروژه</a></div>`;
  const a = currentProject.analysis;
  return `${pageShell("نمای کلی پروژه", esc(currentProject.name), `<div style="display:flex;gap:8px"><select id="project-picker" onchange="selectProject(this.value)">${selectedProjectOptions()}</select><a class="btn secondary" href="/api/projects/${currentProject.id}/report?format=json" target="_blank">خروجی JSON</a></div>`)}
  <div class="grid grid-4">${metric("سلامت کلی",a.health_score+"/100","امتیاز شفاف و قابل ردیابی","◉")}${metric("فایل‌های منبع",a.file_count,"همه فایل‌های قابل تحلیل","≡")}${metric("خط کد",a.code_lines.toLocaleString(),"خط‌های غیر خالی","⌁")}${metric("وابستگی",a.dependency_count,"پکیج‌های شناسایی‌شده","≋")}</div>
  <div class="grid grid-2" style="margin-top:16px"><div class="card"><div class="card-head"><h2>DNA Fingerprint</h2><small>${a.fingerprint.sha}</small></div><p style="font:800 18px Manrope">${esc(a.fingerprint.profile)}</p><code style="color:var(--muted);word-break:break-all">${a.fingerprint.sha}</code></div>
  <div class="card"><div class="card-head"><h2>اطلاعات منبع</h2></div><table><tr><td>نام</td><td>${esc(a.name)}</td></tr><tr><td>نوع منبع</td><td>${esc(currentProject.source_type)}</td></tr><tr><td>منبع</td><td style="direction:ltr;text-align:right">${esc(currentProject.source)}</td></tr></table></div></div>`;
}

async function renderArchitecture() {
  if (!currentProject) await loadProjects();
  if (!currentProject) return pageShell("نقشه معماری","پروژه‌ای برای نمایش وجود ندارد")+`<div class="empty card">ابتدا پروژه وارد کنید</div>`;
  return `${pageShell("نقشه معماری", esc(currentProject.name),`<select id="project-picker" onchange="selectProject(this.value)">${selectedProjectOptions()}</select>`)}
  <div class="card"><div class="architecture" id="architecture"></div></div>`;
}

async function renderLanguages() {
  if (!currentProject) await loadProjects();
  if (!currentProject) return pageShell("هوش زبان‌ها","پروژه‌ای برای تحلیل وجود ندارد");
  const a=currentProject.analysis;
  return `${pageShell("هوش زبان‌ها",esc(currentProject.name),`<select id="project-picker" onchange="selectProject(this.value)">${selectedProjectOptions()}</select>`)}
  <div class="grid grid-2"><div class="card"><div class="card-head"><h2>توزیع زبان‌ها</h2></div><div class="chart-wrap"><canvas id="languageChart"></canvas></div></div>
  <div class="card"><div class="card-head"><h2>جزئیات زبان‌ها</h2></div><div class="table-wrap"><table><thead><tr><th>زبان</th><th>تعداد فایل</th><th>درصد</th></tr></thead><tbody>${a.languages.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.files}</td><td><div class="progress"><span style="width:${x.percent}%"></span></div>${x.percent}%</td></tr>`).join("")}</tbody></table></div></div></div>`;
}

async function renderQuality() {
  if (!currentProject) await loadProjects();
  if (!currentProject) return pageShell("کیفیت کد","پروژه‌ای برای تحلیل وجود ندارد");
  const q=currentProject.analysis.quality;
  return `${pageShell("کیفیت کد",esc(currentProject.name),`<select id="project-picker" onchange="selectProject(this.value)">${selectedProjectOptions()}</select>`)}
  <div class="grid grid-3">${metric("امتیاز کیفیت",q.score,"قابل محاسبه از یافته‌های کد","✓")}${metric("کارهای TODO",q.todos,"تعداد هشدارهای TODO","◷")}${metric("فایل‌های بزرگ",q.large_files.length,"بیش از 500 خط","≡")}</div>
  <div class="grid grid-2" style="margin-top:16px"><div class="card"><div class="card-head"><h2>فایل‌های بزرگ</h2></div>${q.large_files.length?`<table>${q.large_files.slice(0,20).map(x=>`<tr><td style="direction:ltr;text-align:right">${esc(x.path)}</td><td>${x.lines} خط</td></tr>`).join("")}</table>`:"<p style='color:var(--muted)'>هیچ فایل بزرگ شناسایی نشد.</p>"}</div>
  <div class="card"><div class="card-head"><h2>نمونه TODO</h2></div>${q.todo_examples.length?q.todo_examples.slice(0,10).map(x=>`<div style="font-size:12px;padding:8px;border-bottom:1px solid var(--line);direction:ltr;text-align:left">${esc(x)}</div>`).join(""):"<p style='color:var(--muted)'>یادداشت TODO یافت نشد.</p>"}</div></div>`;
}

async function renderSecurity() {
  if (!currentProject) await loadProjects();
  if (!currentProject) return pageShell("بازرس امنیت","پروژه‌ای برای تحلیل وجود ندارد");
  const s=currentProject.analysis.security;
  return `${pageShell("بازرس امنیت",esc(currentProject.name),`<select id="project-picker" onchange="selectProject(this.value)">${selectedProjectOptions()}</select>`)}
  <div class="grid grid-3">${metric("امتیاز امنیت",s.score,"بر پایه یافته‌های دفاعی","◆")}${metric("کل یافته‌ها",s.finding_count,"بدون اجرای کد پروژه","◎")}${metric("روش تحلیل","Static","فقط محتوای متن فایل‌ها","✓")}</div>
  <div class="card" style="margin-top:16px"><div class="card-head"><h2>یافته‌های محتمل</h2><small>نتیجه نمونه‌های امضاپایه است</small></div>${s.findings.length?s.findings.map(x=>`<div class="finding"><h3>${esc(x.title)}</h3><p style="direction:ltr;text-align:right">${esc(x.detail)}</p></div>`).join(""):"<p style='color:var(--muted)'>هیچ الگوی محرمانه مشخصی یافت نشد.</p>"}</div>`;
}

async function renderDependencies() {
  if (!currentProject) await loadProjects();
  if (!currentProject) return pageShell("وابستگی‌ها","پروژه‌ای برای تحلیل وجود ندارد");
  const d=currentProject.analysis.dependencies;
  return `${pageShell("وابستگی‌ها",esc(currentProject.name),`<select id="project-picker" onchange="selectProject(this.value)">${selectedProjectOptions()}</select>`)}
  ${Object.keys(d).length?Object.entries(d).map(([manager,list])=>`<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>${esc(manager)}</h2><span class="badge">${list.length} پکیج</span></div><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">${list.map(x=>`<div style="background:#0b1222;border:1px solid var(--line);border-radius:9px;padding:10px;font-size:12px">${esc(x)}</div>`).join("")}</div></div>`).join(""):"<div class='empty card'>وابستگی شناخته‌شده‌ای یافت نشد</div>"}`;
}

async function renderAssistant() {
  await loadProjects();
  return `${pageShell("دستیار هوشمند", "پرسش‌های تحلیلی درباره پروژه انتخاب‌شده")}
  <div class="card chat"><div class="messages" id="messages"><div class="message bot">سلام. درباره سلامت، معماری، کیفیت یا امنیت پروژه‌ای که انتخاب کرده‌اید بپرسید.</div></div><div class="chat-form"><input id="question" class="field-select" placeholder="مثلاً نقاط ضعف اصلی چیست؟"><button class="btn" id="ask-btn">ارسال</button></div></div>`;
}

async function renderHealth() {
  if (!currentProject) await loadProjects();
  if (!currentProject) return pageShell("گزارش سلامت","پروژه‌ای برای گزارش وجود ندارد");
  const a=currentProject.analysis;
  return `${pageShell("گزارش سلامت",esc(currentProject.name),`<select id="project-picker" onchange="selectProject(this.value)">${selectedProjectOptions()}</select>`)}
  <div class="grid grid-3">${metric("سلامت کلی",a.health_score+"/100","سنجش ترکیبی","◉")}${metric("کیفیت",a.quality.score+"/100","شفاف و قابل اتکا","✓")}${metric("امنیت",a.security.score+"/100","بر پایه اسکن الگو","◆")}</div>
  <div class="card" style="margin-top:16px"><div class="card-head"><h2>شاخص‌های شفاف‌سازی</h2></div><table><tbody>
  <tr><td>کیفیت کد</td><td><div class="progress"><span style="width:${a.quality.score}%"></span></div></td><td>${a.quality.score}%</td></tr>
  <tr><td>وضعیت امنیتی</td><td><div class="progress"><span style="width:${a.security.score}%"></span></div></td><td>${a.security.score}%</td></tr>
  <tr><td>پوشش ساختاری</td><td><div class="progress"><span style="width:${a.file_count?75:40}%"></span></div></td><td>${a.file_count?75:40}%</td></tr></tbody></table></div>`;
}

async function renderRoadmap() {
  if (!currentProject) await loadProjects();
  if (!currentProject) return pageShell("نقشه راه توسعه","پروژه‌ای برای تحلیل وجود ندارد");
  const r=currentProject.analysis.roadmap;
  return `${pageShell("نقشه راه توسعه",esc(currentProject.name),`<select id="project-picker" onchange="selectProject(this.value)">${selectedProjectOptions()}</select>`)}
  <div class="card">${r.map((item,i)=>`<div class="roadmap-item"><span class="badge ${item.priority==="High"?"red":item.priority==="Medium"?"yellow":""}">${esc(item.priority)}</span><div><h3 style="margin:0 0 5px;font-size:14px">${esc(item.title)}</h3><p style="margin:0;color:var(--muted);font-size:12px">${esc(item.detail)}</p></div></div>`).join("")}</div>`;
}

async function renderHistory() {
  await loadProjects();
  return `${pageShell("تاریخچه تحلیل", "تمام پروژه‌های تحلیل‌شده در پایگاه داده")}
  <div class="card table-wrap"><table><thead><tr><th>نام پروژه</th><th>منبع</th><th>سلامت</th><th>تاریخ</th></tr></thead><tbody>${projects.map(p=>`<tr class="clickable" onclick="openProject(${p.id})"><td>${esc(p.name)}</td><td>${esc(p.source_type)}</td><td><span class="badge">${p.health_score ?? "-"}</span></td><td style="direction:ltr;text-align:right">${esc(p.created_at)}</td></tr>`).join("")}</tbody></table></div>`;
}

async function renderComparison() {
  await loadProjects();
  if (!projects.length) return pageShell("مقایسه پروژه‌ها","ابتدا پروژه وارد کنید");
  return `${pageShell("مقایسه پروژه‌ها","انتخاب چند پروژه برای مقایسه")}
  <div class="card"><div id="comparison-list" class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">${projects.map(p=>`<label style="border:1px solid var(--line);padding:12px;border-radius:10px"><input type="checkbox" value="${p.id}" ${projects.indexOf(p)<2?"checked":""}> ${esc(p.name)}</label>`).join("")}</div><button class="btn" style="margin-top:14px" id="compare-btn">مقایسه</button></div><div id="comparison-result" style="margin-top:16px"></div>`;
}

async function renderSettings() {
  const settings=await api("/api/settings");
  return `${pageShell("تنظیمات","تنظیمات رابط و تحلیل")}
  <div class="grid grid-2"><div class="card"><div class="card-head"><h2>ظاهر و زبان</h2></div><div class="form-grid"><div class="field"><label>زبان پیش‌فرض</label><select id="setting-language"><option value="fa" ${settings.language==="fa"?"selected":""}>فارسی</option><option value="en">English</option></select></div><div class="field"><label>تم</label><select><option>Dark</option></select></div></div></div>
  <div class="card"><div class="card-head"><h2>اتصال GitHub</h2></div><p style="color:var(--muted);font-size:13px">${settings.github_token_configured?"توکن GitHub در محیط سرور تنظیم شده است.":"از مخازن عمومی بدون توکن استفاده می‌شود."}</p><button class="btn" id="save-settings">ذخیره تنظیمات</button></div></div>`;
}

function renderAbout() {
  return `${pageShell("درباره ProjectDNA","شناخت DNA پشت هر پروژه نرم‌افزاری")}
  <div class="card" style="max-width:850px"><h2 style="font-size:22px">ProjectDNA</h2><p style="color:var(--muted);line-height:2">ProjectDNA یک پلتفرم تحلیل هوشمند پروژه‌های نرم‌افزاری است که با بررسی ایمن و صرفاً ایستا، به زبان‌ها، ساختار معماری، کیفیت، امنیت، وابستگی‌ها و نقشه توسعه پروژه دید می‌دهد. این محصول هرگز کد واردشده را اجرا نمی‌کند.</p><div class="grid grid-3" style="margin-top:20px">${["تحلیل ZIP و GitHub","خروجی JSON و گزارش HTML","تاریخچه و مقایسه پایدار"].map(x=>`<div style="border:1px solid var(--line);border-radius:12px;padding:16px">${x}</div>`).join("")}</div></div>`;
}

const renderers = {dashboard:renderDashboard,import:renderImport,overview:renderOverview,architecture:renderArchitecture,languages:renderLanguages,quality:renderQuality,security:renderSecurity,dependencies:renderDependencies,assistant:renderAssistant,health:renderHealth,roadmap:renderRoadmap,history:renderHistory,comparison:renderComparison,settings:renderSettings,about:renderAbout};

async function selectProject(id) {
  currentProject=await api(`/api/projects/${id}`);
  const page=location.pathname.split("/").filter(Boolean)[0] || "dashboard";
  await renderPage(page);
  history.replaceState(null,"",`/${page}`);
}

async function openProject(id) {
  await selectProject(id);
  location.href="/overview";
}

async function renderPage(page) {
  document.querySelectorAll(".nav-item").forEach(el=>el.classList.toggle("active",el.dataset.page===page));
  const app=document.getElementById("app");
  app.innerHTML=await renderers[page]();
  if (page==="dashboard" || page==="languages") drawLanguageChart();
  if (page==="architecture") drawArchitecture();
  if (page==="import") setupImport();
  if (page==="assistant") setupAssistant();
  if (page==="comparison") setupComparison();
  if (page==="settings") setupSettings();
}

function drawLanguageChart() {
  if (!currentProject || typeof Chart==="undefined") return;
  const canvas=document.getElementById("languageChart");
  if (!canvas) return;
  new Chart(canvas,{type:"doughnut",data:{labels:currentProject.analysis.languages.map(x=>x.name),datasets:[{data:currentProject.analysis.languages.map(x=>x.percent),backgroundColor:["#8057ff","#38a7ff","#35d7c2","#ffc857","#ff667d","#a0aabd"],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom",labels:{color:"#aeb6c8",padding:14}}},cutout:"68%"}});
}

function drawArchitecture() {
  if (typeof d3==="undefined") return;
  const host=document.getElementById("architecture");
  if (!host) return;
  const data=currentProject.analysis.architecture.root;
  const root=d3.hierarchy({name:"Repository",children:data.children});
  const width=host.clientWidth,height=host.clientHeight;
  const tree=d3.tree().size([width-180,height-100]);
  const nodes=tree(root);
  const svg=d3.select(host).append("svg");
  const g=svg.append("g").attr("transform","translate(90,50)");
  g.selectAll("line").data(nodes.links()).enter().append("line").attr("x1",d=>d.source.x).attr("y1",d=>d.source.y).attr("x2",d=>d.target.x).attr("y2",d=>d.target.y).attr("stroke","#3a4663").attr("stroke-width",1);
  const node=g.selectAll("g").data(nodes.descendants()).enter().append("g").attr("transform",d=>`translate(${d.x},${d.y})`);
  node.append("rect").attr("x",-48).attr("y",-24).attr("width",96).attr("height",48).attr("rx",10).attr("fill",d=>d.depth?"#151d31":"#6d50d8").attr("stroke","#8057ff").attr("stroke-opacity",.4);
  node.append("text").attr("text-anchor","middle").attr("dy",5).attr("fill","#fff").attr("font-size",11).text(d=>d.data.name.length>12?d.data.name.slice(0,12)+"…":d.data.name);
}

async function setupImport() {
  const table=document.getElementById("recent-table");
  table.innerHTML=`<table><tbody>${projects.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.source_type)}</td><td><button class="btn secondary" onclick="openProject(${p.id})">باز کردن</button></td></tr>`).join("")||"<tr><td>پروژه‌ای وجود ندارد</td></tr>"}</tbody></table>`;
  const github=document.getElementById("github-form");
  github?.addEventListener("submit",async e=>{
    e.preventDefault();const button=github.querySelector("button");button.disabled=true;button.textContent="در حال تحلیل...";
    try{const result=await api("/api/import/github",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:new FormData(github).get("url")})});currentProject=await api(`/api/projects/${result.id}`);toast("پروژه با موفقیت تحلیل شد");await setupImport();}catch(err){toast(err.message);}finally{button.disabled=false;button.textContent="تحلیل مخزن";}
  });
  const input=document.getElementById("zip-file"),zone=document.getElementById("dropzone");
  async function upload(file){if(!file)return;const form=new FormData();form.append("file",file);try{const result=await api("/api/import/zip",{method:"POST",body:form});currentProject=await api(`/api/projects/${result.id}`);toast("فایل ZIP تحلیل شد");await setupImport();}catch(err){toast(err.message);}}
  input?.addEventListener("change",()=>upload(input.files[0]));
  zone?.addEventListener("dragover",e=>{e.preventDefault();zone.classList.add("drag")});
  zone?.addEventListener("dragleave",()=>zone.classList.remove("drag"));
  zone?.addEventListener("drop",e=>{e.preventEvent?.();e.preventDefault();zone.classList.remove("drag");upload(e.dataTransfer.files[0])});
}

function setupAssistant() {
  const ask=async()=>{
    const input=document.getElementById("question");const question=input.value.trim();if(!question)return;
    const messages=document.getElementById("messages");messages.insertAdjacentHTML("beforeend",`<div class="message user">${esc(question)}</div>`);input.value="";
    try{const result=await api("/api/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question,project_id:currentProject?.id})});messages.insertAdjacentHTML("beforeend",`<div class="message bot">${esc(result.answer)}</div>`);messages.scrollTop=messages.scrollHeight;}catch(err){toast(err.message);}
  };
  document.getElementById("ask-btn")?.addEventListener("click",ask);
  document.getElementById("question")?.addEventListener("keydown",e=>{if(e.key==="Enter")ask()});
}

function setupComparison() {
  document.getElementById("compare-btn")?.addEventListener("click",async()=>{
    const ids=[...document.querySelectorAll("#comparison-list input:checked")].map(x=>x.value);
    if(ids.length<2){toast("حداقل دو پروژه انتخاب کنید");return;}
    const data=await api(`/api/projects/compare?ids=${ids.join(",")}`);
    document.getElementById("comparison-result").innerHTML=`<div class="card table-wrap"><table><thead><tr><th>پروژه</th><th>سلامت</th><th>کیفیت</th><th>امنیت</th><th>فایل</th><th>وابستگی</th></tr></thead><tbody>${data.map(p=>`<tr><td>${esc(p.name)}</td><td>${p.health_score}</td><td>${p.quality_score}</td><td>${p.security_score}</td><td>${p.file_count}</td><td>${p.dependency_count}</td></tr>`).join("")}</tbody></table></div>`;
  });
}

function setupSettings() {
  document.getElementById("save-settings")?.addEventListener("click",async()=>{
    const language=document.getElementById("setting-language").value;
    await api("/api/settings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({language})});
    document.documentElement.dir=language==="fa"?"rtl":"ltr";document.documentElement.lang=language;toast("تنظیمات ذخیره شد");
  });
  document.getElementById("language-button")?.addEventListener("click",()=>{location.href="/settings"});
}

async function boot() {
  nav();
  await loadProjects();
  const path=location.pathname.split("/").filter(Boolean)[0]||"dashboard";
  await renderPage(path);
  document.getElementById("menu-button")?.addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
  document.addEventListener("click",async e=>{
    const link=e.target.closest("a.nav-item");
    if(link){e.preventEvent?.();e.preventDefault();const page=link.dataset.page;history.pushState(null,"",`/${page}`);await renderPage(page);}
  });
}

window.addEventListener("popstate",()=>renderPage(location.pathname.split("/").filter(Boolean)[0]||"dashboard"));
boot();
