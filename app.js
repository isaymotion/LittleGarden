(() => {
  "use strict";
  const STORAGE_KEY = "little-garden-expenses-v1";
  const KEYS = {views:"little-garden-saved-views",lastCategory:"little-garden-last-category",theme:"little-garden-theme",skin:"little-garden-skin",textSize:"little-garden-text-size",navCollapsed:"little-garden-nav-collapsed",seenNews:"little-garden-seen-news",importUndo:"little-garden-import-undo",lastBackup:"little-garden-last-backup",recovery:"little-garden-expenses-recovery",budgets:"little-garden-budgets",recurring:"little-garden-recurring",income:"little-garden-income-v1",lastMethod:"little-garden-last-method",backupSnooze:"little-garden-backup-snooze",payMe:"little-garden-pay-me-v1",methods:"little-garden-methods",trips:"little-garden-trips-v1",subs:"little-garden-subscriptions-v1",subsMigrated:"little-garden-subs-migrated",subsSkipped:"little-garden-subs-skipped",paypalAdded:"little-garden-paypal-added"};
  const DEFAULT_METHODS = ["Cash","GCash","Card","Bank transfer","PayPal","Other"];
  const NO_METHOD = "Not set";
  /* Income categories (2.13.0). "Other income" must stay last: anything unknown falls back to it. Old records get one guessed from their source. */
  const INCOME_CATEGORIES = [
    {name:"Salary",icon:"💼",color:"#5f9e6e",words:/salary|sweldo|payroll|wage|pay ?slip|kinsenas|katapusan/},
    {name:"Payment for goods",icon:"📦",color:"#c59b75",words:/sold|sale|selling|order|goods|product|benta/},
    {name:"Payment for services",icon:"🛠️",color:"#7a9cc6",words:/service|consult|fee|freelance|commission|\bpf\b|tutor|reading/},
    {name:"Remittance",icon:"💸",color:"#d98d8b",words:/remit|padala|western union|palawan|cebuana/},
    {name:"Bonus & 13th month",icon:"🎉",color:"#e7b66c",words:/bonus|13th|14th|incentive/},
    {name:"Allowance & honorarium",icon:"🎓",color:"#9a8ab8",words:/allowance|honorari|stipend|per diem|hazard/},
    {name:"Refunds & reimbursements",icon:"↩️",color:"#79b9c0",words:/refund|reimburs|cashback|cash back|rebate|return/},
    {name:"Interest & investments",icon:"📈",color:"#6f9a8d",words:/interest|dividend|invest|stock|fund|mp2|time deposit|crypto/},
    {name:"Rental income",icon:"🏠",color:"#b9a04a",words:/rent|lease|tenant|airbnb/},
    {name:"Gifts",icon:"🎁",color:"#df9fc0",words:/gift|regalo|aguinaldo|ampao|angpao|birthday|christmas money/},
    {name:"Business income",icon:"🏪",color:"#c47fa5",words:/business|store|sari-sari|shop|profit|tindahan/},
    {name:"Side hustle",icon:"✨",color:"#e5a58e",words:/side hustle|sideline|raket|gig|extra job|moonlight/,first:true},
    {name:"Government aid (ayuda)",icon:"🏛️",color:"#8099c5",words:/ayuda|dswd|4ps|tupad|gsis|sss|pension|government|gov't|philhealth/},
    {name:"Loan received",icon:"🤝",color:"#a6b9a0",words:/loan|utang|borrow|hiram|lend/,first:true},
    {name:"Sale of property",icon:"🔑",color:"#b08a63",words:/(sold|sale of|selling) (the |my |our )?(house|lot|land|condo|car|property|unit)|property sale/,first:true},
    {name:"Other income",icon:"🌱",color:"#a9b0a2",words:null}
  ];
  const incomeCat = name => INCOME_CATEGORIES.find(c=>c.name===name) || INCOME_CATEGORIES[INCOME_CATEGORIES.length-1];
  const guessIncomeCat = text => { const t=String(text||"").toLowerCase(); return ([...INCOME_CATEGORIES.filter(c=>c.first),...INCOME_CATEGORIES.filter(c=>!c.first)].find(c=>c.words&&c.words.test(t))||INCOME_CATEGORIES[INCOME_CATEGORIES.length-1]).name; };
  const methodColors = {"Cash":"#80a878","GCash":"#8099c5","Card":"#d98d8b","Bank transfer":"#e7b66c","PayPal":"#5c7fb0","Other":"#b7a2d3","Not set":"#a9b0a2"};
  const METHOD_PALETTE = ["#79b9c0","#c59b75","#df9fc0","#9a8ab8","#b9a04a","#e5a58e","#a6b9a0","#c47fa5"];
  const FREQS = {monthly:"Monthly",weekly:"Weekly",quarterly:"Every 3 months",yearly:"Yearly"};
  const WEEKDAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const META = window.APP_META || {name:"Little Garden",version:""};
  const CHANGELOG = Array.isArray(window.APP_CHANGELOG) ? window.APP_CHANGELOG : [];
  const lsGet = key => { try { return localStorage.getItem(key); } catch(e) { return null; } };
  const lsSet = (key,value) => { try { localStorage.setItem(key,value); return true; } catch(e) { return false; } };
  const lsDel = key => { try { localStorage.removeItem(key); } catch(e) {} };
  /* Payment methods: her own list (version 2.4). An expense keeps whatever it was saved with, even after that method leaves the list. */
  const tidyName = (value,max) => String(value ?? "").trim().replace(/\s+/g," ").slice(0,max);
  function cleanMethods(v){
    if(!Array.isArray(v))return [...DEFAULT_METHODS];
    const out=[],seen=new Set();
    v.forEach(x=>{const name=tidyName(x,30),key=name.toLowerCase();if(!name||key===NO_METHOD.toLowerCase()||seen.has(key))return;seen.add(key);out.push(name);});
    return out.slice(0,20);
  }
  let METHODS = cleanMethods((()=>{ try { return JSON.parse(lsGet(KEYS.methods)); } catch(e) { return null; } })());
  // 2.12.0: PayPal joins the list once for anyone who already has a saved list (before "Other"). If she removes it later, it stays removed.
  if(!lsGet(KEYS.paypalAdded)){
    if(lsGet(KEYS.methods)!==null&&!METHODS.some(m=>m.toLowerCase()==="paypal")&&METHODS.length<20){
      const at=METHODS.findIndex(m=>m.toLowerCase()==="other");
      METHODS.splice(at<0?METHODS.length:at,0,"PayPal");
      lsSet(KEYS.methods,JSON.stringify(METHODS));
    }
    lsSet(KEYS.paypalAdded,"1");
  }
  const cleanMethod = value => { const name=tidyName(value,30),key=name.toLowerCase(); if(!name||key===NO_METHOD.toLowerCase())return ""; return METHODS.find(m=>m.toLowerCase()===key) || name; };
  // A renamed default keeps its colour: "GCash/Maya" stays GCash blue (2.6.2).
  const methodColor = name => methodColors[name] || methodColors[Object.keys(methodColors).find(k=>k!=="Other"&&String(name).toLowerCase().startsWith(k.toLowerCase()))] || METHOD_PALETTE[Math.abs([...String(name)].reduce((n,c)=>(n*31+c.charCodeAt(0))|0,7))%METHOD_PALETTE.length];
  const categories = [
    {name:"Groceries", icon:"🥬", area:"Daily living", color:"#80a878"},
    {name:"Restaurants & Dining", icon:"🍲", area:"Daily living", color:"#e7b66c"},
    {name:"Coffee & Snacks", icon:"☕", area:"Daily living", color:"#9c7356"},
    {name:"Medications & Healthcare", icon:"🌼", area:"Health & care", color:"#d98d8b"},
    {name:"Property & Real Estate", icon:"🏡", area:"Property & transport", color:"#9a8ab8"},
    {name:"Rent & Housing", icon:"🏠", area:"Property & transport", color:"#7a6fa0"},
    {name:"Utilities & Internet", icon:"💧", area:"Daily living", color:"#79b9c0"},
    {name:"Subscriptions", icon:"📺", area:"Daily living", color:"#8fb6d9"},
    {name:"Pets", icon:"🐾", area:"Health & care", color:"#c59b75"},
    {name:"Transportation", icon:"🚲", area:"Property & transport", color:"#8099c5"},
    {name:"Travel", icon:"✈️", area:"Property & transport", color:"#4f9a8f"},
    {name:"Shopping & Personal Care", icon:"🌷", area:"Health & care", color:"#df9fc0"},
    {name:"Beauty & Grooming", icon:"💇", area:"Health & care", color:"#b86b8a"},
    {name:"Clothes", icon:"👗", area:"Health & care", color:"#c47fa5"},
    {name:"Hobbies & Entertainment", icon:"🎨", area:"Lifestyle & other", color:"#b7a2d3"},
    {name:"Gadgets", icon:"📱", area:"Lifestyle & other", color:"#c46b5a"},
    {name:"Education & Professional Development", icon:"📚", area:"Lifestyle & other", color:"#a6b9a0"},
    {name:"Professional Fees", icon:"🩺", area:"Lifestyle & other", color:"#c98a4b"},
    {name:"Books", icon:"📖", area:"Lifestyle & other", color:"#b9a04a"},
    {name:"Gifts & Donations", icon:"🎁", area:"Lifestyle & other", color:"#e5a58e"},
    {name:"Taxes & Government Fees", icon:"🏛️", area:"Lifestyle & other", color:"#7d8a99"},
    {name:"Miscellaneous", icon:"🍃", area:"Lifestyle & other", color:"#a9b0a2"}
  ];
  const areas = [
    {name:"Daily living", color:"#80a878"},
    {name:"Health & care", color:"#d98d8b"},
    {name:"Property & transport", color:"#8099c5"},
    {name:"Lifestyle & other", color:"#b7a2d3"}
  ];
  const $ = id => document.getElementById(id);
  const moneyFormat = new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP"});
  const money = amount => moneyFormat.format(Number(amount)||0);
  const localDate = (d=new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const currentMonth = () => localDate().slice(0,7);
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const categoryNames = categories.map(c=>c.name);
  let loadWarning = "";
  let expenses = loadExpenses();
  let installPrompt = null;
  let selectedCalendarDate = "";   // day picked on the Calendar screen
  let journalDate = "";            // single-day filter on the Transactions screen
  let editReturn = "";             // screen to go back to after an edit is saved or cancelled
  let undoEntry = null;
  let undoTimer = null;
  let customViews = loadCustomViews();
  let journalMethod = "";          // payment-method filter on the Transactions screen ("" = any)
  let budgets = cleanBudgets(readJSON(KEYS.budgets));
  let recurring = cleanRecurring(readJSON(KEYS.recurring));
  let income = cleanIncome(readJSON(KEYS.income));
  let trips = cleanTrips(readJSON(KEYS.trips));
  let subs = cleanSubs(readJSON(KEYS.subs));
  let journalTrip = "";            // trip filter on the Transactions screen ("" = any)
  let categoryTouched = false, methodTouched = false, tripTouched = false;   // set when she picks one herself, so suggestions stop overriding it
  let itemLookup = new Map();

  function validDate(s){
    if(typeof s!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y,m,d]=s.split("-").map(Number),date=new Date(y,m-1,d);
    return y>=1900 && date.getFullYear()===y && date.getMonth()===m-1 && date.getDate()===d;   // rejects 2026-02-31 and the like
  }
  function isoStamp(value){
    if(typeof value!=="string" && typeof value!=="number") return "";
    const d=new Date(value);
    return Number.isNaN(d.getTime()) ? "" : d.toISOString();
  }
  function normalizeExpense(raw, index=0) {
    if (!raw || typeof raw!=="object") throw new Error(`Row ${index+1}: expected an expense object.`);
    const date = String(raw.date ?? raw.Date ?? "").trim();
    const item = String(raw.item ?? raw.description ?? raw.Item ?? "").trim();
    const priceRaw = raw.price ?? raw.amount ?? raw.Price;
    const price = typeof priceRaw==="string" ? Number(priceRaw.replace(/[₱,\s]/g,"")) : Number(priceRaw);
    const category = String(raw.category ?? raw.Category ?? "Miscellaneous").trim();
    if (!validDate(date)) throw new Error(`Row ${index+1}: invalid or missing date.`);
    if (!item || item.length>120) throw new Error(`Row ${index+1}: item must be 1–120 characters.`);
    if (!Number.isFinite(price) || price<=0 || price>999999999) throw new Error(`Row ${index+1}: price must be greater than zero and within the supported limit.`);
    if (!categoryNames.includes(category)) throw new Error(`Row ${index+1}: unknown category "${category}". Use one of the ${categoryNames.length} fixed categories.`);
    const notes = String(raw.notes ?? raw.Notes ?? "").trim();
    const now=new Date().toISOString(),created=isoStamp(raw.createdAt ?? raw.createdat)||now;
    const out={id:String(raw.id || makeId()).slice(0,80),date,item,price:Math.round(price*100)/100,category,method:cleanMethod(raw.method ?? raw.Method ?? raw["paid with"]),notes:notes.slice(0,500),createdAt:created,updatedAt:isoStamp(raw.updatedAt ?? raw.updatedat)||created};
    // Optional (version 2.4): the trip it belongs to, and the amount as typed in a foreign currency. `price` is always pesos.
    const trip=String(raw.trip ?? "").trim().slice(0,80);if(trip)out.trip=trip;
    const fxAmount=cleanAmount(raw.fxAmount ?? raw.foreignamount),fxCurrency=String(raw.fxCurrency ?? raw.foreigncurrency ?? "").trim().toUpperCase();
    if(fxAmount&&/^[A-Z]{3}$/.test(fxCurrency)&&fxCurrency!=="PHP"){out.fxAmount=fxAmount;out.fxCurrency=fxCurrency;}
    return out;
  }
  function makeId(){ return (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : `e-${Date.now()}-${Math.random().toString(36).slice(2,10)}`; }
  function loadExpenses(){
    try {
      const raw=localStorage.getItem(STORAGE_KEY);
      if(!raw) return [];
      const parsed=JSON.parse(raw);
      if(!Array.isArray(parsed)) throw new Error("Saved data is not a list.");
      const good=[],seen=new Set();let skipped=0;
      parsed.forEach((r,i)=>{
        try { const e=normalizeExpense(r,i); if(seen.has(e.id)) e.id=makeId(); seen.add(e.id); good.push(e); }
        catch(err) { skipped++; console.warn("Skipped a damaged record",err); }
      });
      if(skipped){
        // Keep an untouched copy so nothing is lost when the cleaned list is next saved.
        if(lsGet(KEYS.recovery)===null) lsSet(KEYS.recovery,raw);
        loadWarning=`${skipped} damaged record${skipped===1?" was":"s were"} skipped when loading. A safety copy of the original data was kept in this browser.`;
      }
      return good;
    } catch(e) {
      console.error("Could not load saved expenses",e);
      const raw=lsGet(STORAGE_KEY);
      if(raw){ if(lsGet(KEYS.recovery)===null) lsSet(KEYS.recovery,raw); loadWarning="Your saved expenses could not be read. A safety copy was kept in this browser. Restore from a backup in Tools and backup."; }
      return [];
    }
  }
  function saveExpenses(){
    try { localStorage.setItem(STORAGE_KEY,JSON.stringify(expenses)); return true; }
    catch(e){ alert("Your browser could not save these records. Storage may be full or disabled. Export a backup and try again."); return false; }
  }
  function getCategory(name){return categories.find(c=>c.name===name)||categories[categories.length-1];}
  function sum(rows){return Math.round(rows.reduce((n,e)=>n+Math.round(e.price*100),0))/100;}
  function init(){
    $("expenseDate").value=localDate();
    $("reportMonth").value=currentMonth();
    categories.forEach(c=>{
      $("expenseCategory").add(new Option(`${c.icon} ${c.name}`,c.name));
      $("categoryFilter").add(new Option(c.name,c.name));
      $("recurringCategory").add(new Option(`${c.icon} ${c.name}`,c.name));
    });
    fillMethodSelects();
    $("expenseMethod").value=rememberedMethod();
    WEEKDAYS.forEach((d,i)=>$("recurringWeekday").add(new Option(d,String(i))));$("recurringWeekday").value="1";
    MONTH_NAMES.forEach((m,i)=>$("recurringMonth").add(new Option(new Date(2024,i,1).toLocaleDateString("en-PH",{month:"long"}),String(i+1))));$("recurringMonth").value=String(new Date().getMonth()+1);
    CURRENCIES.forEach(c=>$("tripCurrency").add(new Option(`${c[0]} · ${c[1]}`,c[0])));
    resetTripForm();fillTripSelect();autoTrip();syncRecurringFields();
    setEntryOpen(expenses.length===0);   // phones: the form waits behind the + button once there is something to look at
    $("shareBackupTool").classList.toggle("hidden",!canShareBackup);
    $("incomeDate").value=localDate();
    $("budgetCategoryFields").innerHTML=categories.map((c,i)=>`<div class="budget-field"><label for="budgetCat${i}">${c.icon} ${escapeHTML(c.name)}</label><div class="price-input"><span>₱</span><input id="budgetCat${i}" inputmode="decimal" max="999999999" min="0" placeholder="No limit" step="0.01" type="number"/></div></div>`).join("");
    { const lastCategory=lsGet(KEYS.lastCategory); if(categoryNames.includes(lastCategory)) $("expenseCategory").value=lastCategory; }
    $("calendarMonth").value=currentMonth();
    const movedSubs=migrateRecurringSubs();
    bindEvents();
    initSubs();
    initInsightControls();
    initPdfExportControls();
    $("viewAllTransactionsBtn").addEventListener("click",()=>go("transactions"));
    renderAll();
    initShell();
    if(loadWarning) $("formMessage").textContent=loadWarning;
    initPayMe();
    initUpdates();
    if(movedSubs)showUndoToast(`Moved ${movedSubs} ${movedSubs===1?"subscription":"subscriptions"} from Recurring to the new Subscriptions screen.`,false);
    processAutoDebits();
  }
  function bindEvents(){
    $("expenseForm").addEventListener("submit",onSave);
    $("cancelEditBtn").addEventListener("click",cancelEdit);
    ["searchInput","categoryFilter","monthFilter","sortFilter"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",()=>{if(id==="searchInput")$("q").value=$("searchInput").value;renderExpenses();}));
    $("reportMonth").addEventListener("change",()=>setReportMonth($("reportMonth").value));
    $("calendarMonth").addEventListener("change",()=>setReportMonth($("calendarMonth").value));
    document.querySelectorAll("[data-month-step]").forEach(b=>b.addEventListener("click",()=>{
      const [y,m]=selectedMonth().split("-").map(Number),d=new Date(y,m-1+Number(b.dataset.monthStep),1);
      setReportMonth(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`);
    }));
    ["topExpenseLimit","yearSummaryYear","trendYear","heatmapYear"].forEach(id=>$(id).addEventListener("change",renderInsights));
    $("dateRangeForm").addEventListener("submit",renderDateRangeComparison);
    ["categoryChart","areaChart","methodChart","categoryLegend","areaLegend","methodLegend"].forEach(id=>$(id).addEventListener("keydown",event=>{
      if((event.key==="Enter"||event.key===" ")&&event.target.closest("[data-chart-name]")){event.preventDefault();event.target.closest("[data-chart-name]").click();}
    }));
    ["categoryChart","areaChart","methodChart","categoryLegend","areaLegend","methodLegend"].forEach(id=>$(id).addEventListener("click",event=>{
      const target=event.target.closest("[data-chart-name]");
      if(!target)return;
      const name=target.dataset.chartName;
      if(id.startsWith("category"))setJournalFilters({category:name,month:selectedMonth()});
      else if(id.startsWith("method"))setJournalFilters({method:name,month:selectedMonth()});
      else setJournalFilters({query:name,month:selectedMonth()});
      go("transactions");
    }));
    $("clearCalendarDate").addEventListener("click",()=>{selectedCalendarDate="";renderCalendar();});
    $("addOnSelectedDayBtn").addEventListener("click",()=>{if(!selectedCalendarDate)return;const day=selectedCalendarDate;resetForm();$("expenseDate").value=day;autoTrip();editReturn="";go("home",focusEntryForm);});
    $("openDayInJournalBtn").addEventListener("click",()=>{if(!selectedCalendarDate)return;setJournalFilters({date:selectedCalendarDate});go("transactions");});
    $("clearJournalDate").addEventListener("click",()=>{journalDate="";journalMethod="";journalTrip="";renderExpenses();});
    $("expenseCategory").addEventListener("change",()=>{categoryTouched=true;});
    $("expenseMethod").addEventListener("change",()=>{methodTouched=true;});
    $("expenseDate").addEventListener("change",autoTrip);
    $("expenseTrip").addEventListener("change",()=>{tripTouched=true;setCurrencyChoice(true);syncTripFields();});
    document.querySelectorAll('input[name="expenseCurrency"]').forEach(r=>r.addEventListener("change",syncTripFields));
    $("expensePrice").addEventListener("input",syncTripFields);
    $("fabAdd").addEventListener("click",()=>{if($("expenseId").value)resetForm();go("home",focusEntryForm);});
    $("entryCloseBtn").addEventListener("click",()=>{if($("expenseId").value)cancelEdit();else resetForm();setEntryOpen(false);});
    $("recentTransactions").addEventListener("click",event=>{
      const again=event.target.closest("[data-repeat]"),open=event.target.closest("[data-open-item]");
      if(again)repeatExpense(again.dataset.repeat);
      else if(open){setJournalFilters({query:open.dataset.openItem});go("transactions");}
    });
    $("recurringFreq").addEventListener("change",syncRecurringFields);
    $("methodForm").addEventListener("submit",addMethod);
    $("methodCancel").addEventListener("click",()=>{stopRenameMethod();$("methodMessage").textContent="";});
    $("tripForm").addEventListener("submit",saveTrip);
    $("tripCancelBtn").addEventListener("click",()=>{resetTripForm();$("tripMessage").textContent="";});
    $("tripCurrency").addEventListener("change",syncTripRateField);
    $("tripList").addEventListener("click",onTripListClick);
    $("flowYear").addEventListener("change",renderInsights);
    $("shareBackupBtn").addEventListener("click",shareBackup);
    $("shareBackupGo").addEventListener("click",()=>sendBackup(false));
    ["input","change"].forEach(type=>$("expenseItem").addEventListener(type,applySuggestion));
    $("budgetForm").addEventListener("submit",saveBudgetForm);
    $("clearBudgetBtn").addEventListener("click",()=>{budgets=cleanBudgets(null);lsSet(KEYS.budgets,JSON.stringify(budgets));fillBudgetForm(true);renderBudgetHome();$("budgetMessage").textContent="All limits cleared.";});
    $("recurringForm").addEventListener("submit",addRecurring);
    $("incomeForm").addEventListener("submit",addIncome);
    fillIncomeCategories();$("incomeChartMonth").addEventListener("change",renderIncomeChart);
    $("deleteViewBtn").addEventListener("click",deleteSavedView);
    $("undoImportBtn").addEventListener("click",undoImport);
    $("saveViewBtn").addEventListener("click",saveCurrentView);
    $("savedViewSelect").addEventListener("change",applySavedView);
    $("resetFiltersBtn").addEventListener("click",resetFilters);
    $("undoDeleteBtn").addEventListener("click",undoDelete);
    $("undoTrackBtn").addEventListener("click",()=>{const id=toastTrackId;$("undoToast").hidden=true;if(undoTimer)clearTimeout(undoTimer);undoTimer=null;undoEntry=null;if(id)go("subscriptions",()=>trackFromExpense(id));});
    $("exportJsonBtn").addEventListener("click",exportJSON);
    $("exportJsonBtn2").addEventListener("click",exportJSON);
    $("exportCsvBtn").addEventListener("click",exportCSV);
    $("exportPdfBtn").addEventListener("click",()=>sendPdf(false));$("previewPdfBtn").addEventListener("click",previewPdf);
    if(!canSharePdf)$("exportPdfBtn").textContent="Save PDF";
    $("pdfPeriod").addEventListener("change",updatePdfPeriodControls);
    $("importFile").addEventListener("change",importFile);

    window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;$("installTool").classList.remove("hidden");});
    $("installBtn").addEventListener("click",async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("installTool").classList.add("hidden");});
    window.addEventListener("storage",event=>{
      if(event.key===STORAGE_KEY){expenses=loadExpenses();renderAll();}
      else if(event.key===KEYS.views){customViews=loadCustomViews();renderSavedViews();}
      else if([KEYS.budgets,KEYS.recurring,KEYS.income,KEYS.methods,KEYS.trips,KEYS.subs].includes(event.key)){subs=cleanSubs(readJSON(KEYS.subs));budgets=cleanBudgets(readJSON(KEYS.budgets));recurring=cleanRecurring(readJSON(KEYS.recurring));income=cleanIncome(readJSON(KEYS.income));METHODS=cleanMethods(readJSON(KEYS.methods));trips=cleanTrips(readJSON(KEYS.trips));renderAll();}
    });
  }
  function setReportMonth(value){
    $("reportMonth").value=/^\d{4}-\d{2}$/.test(value)?value:currentMonth();
    selectedCalendarDate="";renderAll();
  }
  // One place to set the Transactions filters, so every shortcut (charts, heatmap, calendar, recent items) behaves the same.
  function setJournalFilters({query="",category="",month="",sort="",date="",method="",trip=""}={}){
    journalMethod=method;journalTrip=trip;
    $("searchInput").value=query;$("q").value=query;$("categoryFilter").value=category;
    renderMonthFilter();$("monthFilter").value=month;if($("monthFilter").value!==month)$("monthFilter").value="";
    if(sort)$("sortFilter").value=sort;
    journalDate=date;$("savedViewSelect").value="";renderExpenses();
  }
  function focusEntryForm(){
    const panel=document.querySelector(".entry-panel");
    setEntryOpen(true);
    panel.scrollIntoView({behavior:"auto",block:"start"});
    $("expenseItem").focus({preventScroll:true});
  }
  function onSave(event){
    event.preventDefault();
    const id=$("expenseId").value;
    const fx=fxMode(),typed=$("expensePrice").value,before=id?expenses.find(e=>e.id===id):null;
    const raw={id:id||makeId(),date:$("expenseDate").value,item:$("expenseItem").value,price:typed,category:$("expenseCategory").value,method:$("expenseMethod").value,notes:$("expenseNotes").value,trip:$("expenseTrip").value};
    if(fx){
      // Saved in pesos at the trip's rate. An edit that leaves the foreign amount alone keeps the pesos it was first saved with.
      const same=before&&before.fxCurrency===fx.currency&&before.fxAmount===cleanAmount(typed);
      raw.price=same?before.price:Math.round(Number(typed)*fx.rate*100)/100;raw.fxAmount=typed;raw.fxCurrency=fx.currency;
    }
    let entry;
    try{entry=normalizeExpense(raw);}catch(e){$("formMessage").textContent=e.message;return;}
    const previous=expenses;
    if(id){
      const old=expenses.find(e=>e.id===id);
      entry.updatedAt=new Date().toISOString();
      if(old){entry.createdAt=old.createdAt;expenses=expenses.map(e=>e.id===id?entry:e);}
      else expenses=[...expenses,entry];   // the record was deleted while it was open in the form: keep the edit
    }
    else expenses=[...expenses,entry];
    lsSet(KEYS.lastCategory,entry.category);
    if(entry.method)lsSet(KEYS.lastMethod,entry.method);else lsDel(KEYS.lastMethod);
    if(!saveExpenses()){expenses=previous;return;}
    const back=id?editReturn:"";
    resetForm();renderAll();
    $("formMessage").textContent=id?"Expense updated.":"Expense added to your garden.";
    if(isPhone()){
      setEntryOpen(false);
      if(id)showUndoToast("Expense updated.",false);
      else{const track=untrackedSub(entry);undoEntry={addedId:entry.id};showUndoToast(`Added “${entry.item}”, ${money(entry.price)}.${track?" Track its renewal in Subscriptions?":""}`,true,track?entry.id:null);}
    }
    if(back&&back!=="home")go(back);
  }
  function cancelEdit(){const back=editReturn;resetForm();if(back&&back!=="home")go(back);}
  function resetForm(){
    $("expenseForm").reset();$("expenseId").value="";$("expenseDate").value=localDate();editReturn="";$("optionalFields").open=false;categoryTouched=false;methodTouched=false;tripTouched=false;fillMethodSelects();$("expenseMethod").value=rememberedMethod();autoTrip();
    $("saveExpenseBtn").textContent="Add expense";$("cancelEditBtn").classList.add("hidden");$("entryTitle").textContent="New expense";
    { const lastCategory=lsGet(KEYS.lastCategory); if(categoryNames.includes(lastCategory)) $("expenseCategory").value=lastCategory; }
    $("formMessage").textContent="";
  }
  function editExpense(id){
    const from=currentRoute();
    const e=expenses.find(x=>x.id===id);if(!e)return;
    $("expenseId").value=e.id;$("expenseDate").value=e.date;$("expenseItem").value=e.item;$("expensePrice").value=e.price;$("expenseCategory").value=e.category;setMethodValue($("expenseMethod"),e.method);$("expenseNotes").value=e.notes;
    { const t=tripById(e.trip),useFx=!!(t&&t.currency!=="PHP"&&e.fxAmount&&e.fxCurrency===t.currency);
      tripTouched=true;$("expenseTrip").value=t?t.id:"";setCurrencyChoice(useFx);if(useFx)$("expensePrice").value=e.fxAmount;syncTripFields(); }
    $("saveExpenseBtn").textContent="Save changes";$("cancelEditBtn").classList.remove("hidden");
    $("entryTitle").textContent="Edit expense";$("optionalFields").open=!!e.notes;$("formMessage").textContent="";
    editReturn=from==="home"?"":from;
    go("home",focusEntryForm);
  }
  function askDelete(id){
    const entry=expenses.find(e=>e.id===id);if(!entry)return;
    undoEntry={entry,index:expenses.findIndex(e=>e.id===id)};
    const previous=expenses;
    expenses=expenses.filter(e=>e.id!==id);
    if(!saveExpenses()){expenses=previous;undoEntry=null;return;}
    renderAll();showUndoToast(`Deleted “${entry.item}”.`);
  }
  let toastTrackId=null;
  function showUndoToast(message,canUndo=true,trackId=null){
    const toast=$("undoToast");$("undoMessage").textContent=message;toast.hidden=false;
    if(!canUndo)undoEntry=null;
    $("undoDeleteBtn").classList.toggle("hidden",!canUndo);
    toastTrackId=trackId;$("undoTrackBtn").classList.toggle("hidden",!trackId);
    if(undoTimer)clearTimeout(undoTimer);
    undoTimer=setTimeout(()=>{toast.hidden=true;undoEntry=null;undoTimer=null;},8000);
  }
  function undoDelete(){
    if(!undoEntry)return;
    if(undoEntry.addedIds){   // undo of auto-debit payments (version 2.6)
      const ids=new Set(undoEntry.addedIds),previous=expenses;expenses=expenses.filter(e=>!ids.has(e.id));
      if(saveExpenses()){renderAll();$("undoToast").hidden=true;if(undoTimer)clearTimeout(undoTimer);undoTimer=null;}else expenses=previous;
      undoEntry=null;return;
    }
    if(undoEntry.addedId){   // undo of a quick add, a repeat or a subscription renewal
      const previous=expenses;expenses=expenses.filter(e=>e.id!==undoEntry.addedId);
      const back=undoEntry.subRestore&&subById(undoEntry.subRestore.id);
      if(saveExpenses()){if(back){back.next=undoEntry.subRestore.next;back.day=undoEntry.subRestore.day;saveSubs();}renderAll();$("undoToast").hidden=true;if(undoTimer)clearTimeout(undoTimer);undoTimer=null;}else expenses=previous;
      undoEntry=null;return;
    }
    if(expenses.some(e=>e.id===undoEntry.entry.id)){undoEntry=null;$("undoToast").hidden=true;return;}
    expenses.splice(Math.min(undoEntry.index,expenses.length),0,undoEntry.entry);
    if(saveExpenses()){renderAll();$("undoToast").hidden=true;if(undoTimer)clearTimeout(undoTimer);undoTimer=null;undoEntry=null;}
  }
  function renderAll(){refreshYearOptions();renderSummary();renderReports();renderMonthFilter();renderExpenses();renderCalendar();renderComparison();renderSavedViews();renderInsights();renderRecentTransactions();renderBackupMeta();renderSuggestions();renderBudgetHome();renderDue();renderRecurringList();renderIncomeList();fillBudgetForm(false);renderHomeNotices();fillMethodSelects();renderMethodList();fillTripSelect();syncTripFields();renderTrips();renderTripHome();renderSubs();renderSubsHome();$("allCount").textContent=`${expenses.length} ${expenses.length===1?"entry":"entries"}`;}
  function renderRecentTransactions(){
    const host=$("recentTransactions"); if(!host)return; host.innerHTML="";
    const rows=[...expenses].sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt||"").localeCompare(String(a.createdAt||""))).slice(0,5);
    if(!rows.length){host.innerHTML="<div class=\"recent-empty\"><span aria-hidden=\"true\">🌱</span><strong>No transactions yet</strong><span>Your first saved expense will show up here.</span></div>";return;}
    rows.forEach(e=>{
      const c=getCategory(e.category),row=document.createElement("div");row.className="recent-transaction recent-row";
      row.innerHTML=`<button class="recent-open" type="button" data-open-item="${escapeHTML(e.item)}" aria-label="Open ${escapeHTML(e.item)} in Transactions"><span class="recent-category-icon" aria-hidden="true">${c.icon}</span><span class="recent-main"><strong>${escapeHTML(e.item)}</strong><small>${escapeHTML(shortDate(e.date))} · ${escapeHTML(e.category)}</small></span><strong class="recent-amount">${money(e.price)}</strong></button><button class="icon-button repeat-button" type="button" data-repeat="${escapeHTML(e.id)}" aria-label="Add ${escapeHTML(e.item)} again for today" title="Add again for today">↻</button>`;
      host.appendChild(row);});
  }
  function selectedMonth(){return $("reportMonth").value||currentMonth();}
  function renderSummary(){
    const month=currentMonth();const rows=expenses.filter(e=>e.date.startsWith(month));const [y,m]=month.split("-").map(Number);
    const elapsed=new Date().getDate();
    $("monthTotal").textContent=money(sum(rows));$("monthCount").textContent=String(rows.length);
    $("dailyAverage").textContent=money(elapsed?sum(rows)/elapsed:0);
    $("monthLabel").textContent=new Date(y,m-1,1).toLocaleDateString("en-PH",{month:"long",year:"numeric"});
  }
  function renderReports(){renderSummary();const rows=expenses.filter(e=>e.date.startsWith(selectedMonth()));renderPie("categoryChart","categoryLegend",categories.map(c=>({name:c.name,color:c.color,value:sum(rows.filter(e=>e.category===c.name)),icon:c.icon})),sum(rows));renderPie("areaChart","areaLegend",areas.map(a=>({name:a.name,color:a.color,value:sum(rows.filter(e=>getCategory(e.category).area===a.name))})),sum(rows));renderPie("methodChart","methodLegend",[...new Set([...METHODS,...rows.map(e=>e.method).filter(Boolean),NO_METHOD])].map(m=>({name:m,color:methodColor(m),value:sum(rows.filter(e=>(e.method||NO_METHOD)===m))})),sum(rows));renderDailyChart(rows);}
  function renderPie(chartId,legendId,items,total,centre="TOTAL SPENT"){
    const chart=$(chartId),legend=$(legendId);chart.innerHTML="";legend.innerHTML="";
    if(total<=0){chart.innerHTML='<div class="no-chart">Your chart will bloom after your first entry.</div>';return;}
    const ns="http://www.w3.org/2000/svg";const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 220 220");svg.setAttribute("aria-hidden","true");
    let angle=-Math.PI/2;const cx=110,cy=110,r=91;
    const nonzero=items.filter(i=>i.value>0);
    nonzero.forEach((item,index)=>{
      const slice=item.value/total*Math.PI*2;const end=angle+slice;
      let path;
      if(nonzero.length===1){path=document.createElementNS(ns,"circle");path.setAttribute("cx",cx);path.setAttribute("cy",cy);path.setAttribute("r",r);path.setAttribute("fill",item.color);}
      else{
        const x1=cx+r*Math.cos(angle),y1=cy+r*Math.sin(angle),x2=cx+r*Math.cos(end),y2=cy+r*Math.sin(end);
        path=document.createElementNS(ns,"path");path.setAttribute("d",`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${slice>Math.PI?1:0} 1 ${x2} ${y2} Z`);path.setAttribute("fill",item.color);path.setAttribute("stroke","#fffdf7");path.setAttribute("stroke-width","1.5");
      }
      path.dataset.chartName=item.name;path.classList.add("chart-segment");path.setAttribute("tabindex","0");path.setAttribute("role","button");path.setAttribute("aria-label",`Show ${item.name} transactions`);svg.appendChild(path);angle=end;
    });
    const hole=document.createElementNS(ns,"circle");hole.setAttribute("cx",cx);hole.setAttribute("cy",cy);hole.setAttribute("r","52");hole.setAttribute("fill","#fffdf7");svg.appendChild(hole);
    const label=document.createElementNS(ns,"text");label.setAttribute("x",cx);label.setAttribute("y",cy-2);label.setAttribute("text-anchor","middle");label.setAttribute("class","pie-center");label.textContent=money(total);svg.appendChild(label);
    const sub=document.createElementNS(ns,"text");sub.setAttribute("x",cx);sub.setAttribute("y",cy+15);sub.setAttribute("text-anchor","middle");sub.setAttribute("font-size","9");sub.setAttribute("fill","#819080");sub.textContent=centre;svg.appendChild(sub);
    chart.appendChild(svg);
    items.filter(i=>i.value>0).sort((a,b)=>b.value-a.value).forEach(item=>{
      const row=document.createElement("div");row.className="legend-item";
      row.dataset.chartName=item.name;row.classList.add("legend-item-clickable");row.tabIndex=0;row.setAttribute("role","button");row.setAttribute("aria-label",`Show ${item.name} transactions`);
      row.innerHTML=`<span class="legend-dot" style="background:${item.color}"></span><span class="legend-name">${escapeHTML(item.icon?item.icon+" ":"")}${escapeHTML(item.name)}</span><span class="legend-value">${money(item.value)}</span>`;
      legend.appendChild(row);
    });
    if(!legend.children.length)legend.innerHTML='<p class="chart-subtitle">No recorded spending.</p>';
  }
  function renderDailyChart(rows){
    const el=$("dailyChart");el.innerHTML="";const [y,m]=selectedMonth().split("-").map(Number);const days=new Date(y,m,0).getDate();const totals=Array(days).fill(0);
    rows.forEach(e=>{const d=Number(e.date.slice(8,10));if(d>=1&&d<=days)totals[d-1]+=e.price;});
    const max=Math.max(...totals,1);
    totals.forEach((value,i)=>{
      const col=document.createElement("div");col.className="bar-column";const bar=document.createElement("div");bar.className="bar";bar.style.height=`${Math.max(value>0?3:1,(value/max)*105)}px`;bar.title=`${selectedMonth()}-${String(i+1).padStart(2,"0")}: ${money(value)}`;bar.setAttribute("aria-label",`${i+1}: ${money(value)}`);
      const day=document.createElement("span");day.className="day-label";day.textContent=(i===0||i===days-1||(i+1)%5===0)?String(i+1):"";
      col.append(bar,day);el.appendChild(col);
    });
  }

  // Rebuilt on every render so a year that first appears after an add or an import shows up straight away.
  function refreshYearOptions(){
    const thisYear=String(new Date().getFullYear());
    const years=new Set([thisYear,selectedMonth().slice(0,4)]);
    expenses.forEach(e=>years.add(e.date.slice(0,4)));income.forEach(r=>years.add(r.date.slice(0,4)));
    const list=[...years].sort().reverse();
    ["yearSummaryYear","trendYear","flowYear","heatmapYear","pdfYear"].forEach(id=>{
      const select=$(id),keep=select.value;
      if([...select.options].map(o=>o.value).join()===list.join()) return;
      select.innerHTML="";
      list.forEach(y=>select.add(new Option(y,y)));
      select.value=list.includes(keep)?keep:(id==="pdfYear"?thisYear:selectedMonth().slice(0,4));
    });
  }
  function initInsightControls(){
    refreshYearOptions();
    const today=localDate(),monthStart=`${today.slice(0,7)}-01`;
    $("rangeAStart").value=monthStart;$("rangeAEnd").value=today;
    const priorMonth=new Date(Number(today.slice(0,4)),Number(today.slice(5,7))-2,1);
    const priorYear=priorMonth.getFullYear(),priorMonthNum=String(priorMonth.getMonth()+1).padStart(2,"0");
    const priorDays=new Date(priorYear,priorMonth.getMonth()+1,0).getDate();
    const matchingDay=String(Math.min(Number(today.slice(8,10)),priorDays)).padStart(2,"0");
    $("rangeBStart").value=`${priorYear}-${priorMonthNum}-01`;$("rangeBEnd").value=`${priorYear}-${priorMonthNum}-${matchingDay}`;
  }
  function renderInsights(){
    const month=selectedMonth(),monthRows=expenses.filter(e=>e.date.startsWith(month));
    const limit=Number($("topExpenseLimit").value)||5;
    const top=$("topExpensesList");top.innerHTML="";
    [...monthRows].sort((a,b)=>b.price-a.price).slice(0,limit).forEach((e,i)=>{
      const row=document.createElement("button");row.type="button";row.className="top-expense-row";
      row.innerHTML=`<span class="top-rank">${i+1}</span><span class="top-expense-info"><strong>${escapeHTML(e.item)}</strong><small>${escapeHTML(e.date)} · ${escapeHTML(e.category)}</small></span><strong class="top-expense-amount">${money(e.price)}</strong>`;
      row.addEventListener("click",()=>{setJournalFilters({query:e.item,month,sort:"date-desc"});go("transactions");});
      top.appendChild(row);
    });
    if(!top.children.length)top.innerHTML='<p class="chart-subtitle">Your largest expenses for this month will appear here.</p>';
    const year=$("yearSummaryYear").value||new Date().getFullYear().toString(),yearRows=expenses.filter(e=>e.date.startsWith(year)),yearTotal=sum(yearRows);
    $("yearTotal").textContent=money(yearTotal);$("yearMonthlyAverage").textContent=money(yearTotal/12);$("yearEntryCount").textContent=String(yearRows.length);
    const catTotals=categories.map(c=>({name:c.name,icon:c.icon,total:sum(yearRows.filter(e=>e.category===c.name))})).sort((a,b)=>b.total-a.total);
    $("yearTopCategory").textContent=catTotals[0]?.total?`Highest category: ${catTotals[0].icon} ${catTotals[0].name} (${money(catTotals[0].total)})`:"Add entries to see your highest-spending category.";
    { const got=incomeSum(r=>r.date.startsWith(year)),kept=Math.round((got-yearTotal)*100)/100;
      $("yearIncomeLine").textContent=got?`Income ${money(got)} · ${kept>=0?`${money(kept)} kept (${(kept/got*100).toFixed(1)}% savings rate)`:`${money(-kept)} more spent than received`}`:""; }
    renderTrendChart($("trendYear").value||year);renderFlowChart($("flowYear").value||year);renderHeatmap($("heatmapYear").value||year);
  }
  function renderTrendChart(year){
    const holder=$("spendingTrends"),legend=$("trendLegend");holder.innerHTML="";legend.innerHTML="";
    const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 720 250");svg.setAttribute("role","img");svg.setAttribute("aria-label",`Monthly category spending in ${year}`);
    const monthly=categories.map(c=>({category:c,values:Array.from({length:12},(_,m)=>sum(expenses.filter(e=>e.date.startsWith(`${year}-${String(m+1).padStart(2,"0")}`)&&e.category===c.name)))}));
    const max=Math.max(1,...monthly.flatMap(x=>x.values));const left=44,right=700,top=15,bottom=205;
    for(let g=0;g<=4;g++){const y=bottom-(bottom-top)*g/4,line=document.createElementNS(ns,"line");line.setAttribute("x1",left);line.setAttribute("x2",right);line.setAttribute("y1",y);line.setAttribute("y2",y);line.setAttribute("class","trend-gridline");svg.appendChild(line);const lab=document.createElementNS(ns,"text");lab.setAttribute("x",left-7);lab.setAttribute("y",y+4);lab.setAttribute("text-anchor","end");lab.setAttribute("class","trend-axis-label");lab.textContent=compactMoney(max*g/4);svg.appendChild(lab);}
    const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    monthNames.forEach((m,i)=>{const x=left+(right-left)*i/11,t=document.createElementNS(ns,"text");t.setAttribute("x",x);t.setAttribute("y",228);t.setAttribute("text-anchor","middle");t.setAttribute("class","trend-axis-label");t.textContent=m;svg.appendChild(t);});
    monthly.forEach(({category,values})=>{
      const points=values.map((v,i)=>`${left+(right-left)*i/11},${bottom-(bottom-top)*v/max}`).join(" ");
      const line=document.createElementNS(ns,"polyline");line.setAttribute("points",points);line.setAttribute("fill","none");line.setAttribute("stroke",category.color);line.setAttribute("stroke-width","2.2");line.setAttribute("stroke-linejoin","round");line.setAttribute("stroke-linecap","round");line.setAttribute("class","trend-line");line.setAttribute("data-chart-name",category.name);svg.appendChild(line);
      values.forEach((v,i)=>{if(!v)return;const dot=document.createElementNS(ns,"circle");dot.setAttribute("cx",left+(right-left)*i/11);dot.setAttribute("cy",bottom-(bottom-top)*v/max);dot.setAttribute("r","3.2");dot.setAttribute("fill",category.color);dot.setAttribute("aria-label",`${monthNames[i]} ${category.name}: ${money(v)}`);svg.appendChild(dot);});
      const button=document.createElement("button");button.type="button";button.className="trend-legend-item";button.innerHTML=`<i style="background:${category.color}"></i>${category.icon} ${escapeHTML(category.name)}`;button.addEventListener("click",()=>{setJournalFilters({category:category.name});go("transactions");});legend.appendChild(button);
    });
    holder.appendChild(svg);
  }
  // Income beside spending for each month of a year, with the share kept (savings rate) drawn over it.
  function renderFlowChart(year){
    const holder=$("flowChart"),note=$("flowSummary");holder.innerHTML="";note.textContent="";
    const key=m=>`${year}-${String(m+1).padStart(2,"0")}`;
    const got=Array.from({length:12},(_,m)=>incomeSum(r=>r.date.startsWith(key(m)))),spent=Array.from({length:12},(_,m)=>sum(expenses.filter(e=>e.date.startsWith(key(m)))));
    const totalGot=Math.round(got.reduce((a,b)=>a+b*100,0))/100,totalSpent=Math.round(spent.reduce((a,b)=>a+b*100,0))/100;
    if(!totalGot){holder.innerHTML=`<div class="no-chart">No income recorded for ${escapeHTML(year)}. Add it in Income to see what you keep each month.</div>`;return;}
    const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 720 250");svg.setAttribute("role","img");svg.setAttribute("aria-label",`Income, spending and savings rate by month in ${year}`);
    const el=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);Object.keys(attrs).forEach(k=>n.setAttribute(k,attrs[k]));if(text!==undefined)n.textContent=text;svg.appendChild(n);return n;};
    const max=Math.max(1,...got,...spent),left=48,right=672,top=15,bottom=205,band=(right-left)/12,h=v=>(bottom-top)*v/max;
    for(let g=0;g<=4;g++){const y=bottom-(bottom-top)*g/4;el("line",{x1:left,x2:right,y1:y,y2:y,class:"trend-gridline"});el("text",{x:left-7,y:y+4,"text-anchor":"end",class:"trend-axis-label"},compactMoney(max*g/4));el("text",{x:right+7,y:y+4,"text-anchor":"start",class:"trend-axis-label"},`${g*25}%`);}
    const points=[];
    MONTH_NAMES.forEach((name,i)=>{
      const x=left+band*i;
      el("text",{x:x+band/2,y:228,"text-anchor":"middle",class:"trend-axis-label"},name);
      if(got[i])el("rect",{x:x+band*.16,y:bottom-h(got[i]),width:band*.32,height:Math.max(1,h(got[i])),rx:3,class:"flow-income","aria-label":`${name}: ${money(got[i])} received`});
      if(spent[i])el("rect",{x:x+band*.52,y:bottom-h(spent[i]),width:band*.32,height:Math.max(1,h(spent[i])),rx:3,class:"flow-spent","aria-label":`${name}: ${money(spent[i])} spent`});
      if(got[i]){const rate=Math.max(0,Math.min(1,(got[i]-spent[i])/got[i]));points.push({x:x+band/2,y:bottom-(bottom-top)*rate,label:`${name}: ${(100*(got[i]-spent[i])/got[i]).toFixed(0)}% kept`});}
    });
    if(points.length>1)el("polyline",{points:points.map(p=>`${p.x},${p.y}`).join(" "),class:"flow-rate"});
    points.forEach(p=>el("circle",{cx:p.x,cy:p.y,r:4,class:"flow-rate-dot","aria-label":p.label}));
    holder.appendChild(svg);
    flowLastMonth=Math.max(0,...got.map((v,i)=>v||spent[i]?i:0));scrollFlowChart();
    const kept=Math.round((totalGot-totalSpent)*100)/100;
    note.textContent=`${year}: ${money(totalGot)} received, ${money(totalSpent)} spent. ${kept>=0?`${money(kept)} kept, a savings rate of ${(kept/totalGot*100).toFixed(1)}%.`:`${money(-kept)} more spent than received.`}`;
  }
  // On a phone the chart is wider than the screen: bring the latest month with figures into view.
  let flowLastMonth = 0;
  function scrollFlowChart(){const box=$("flowChart");if(box.scrollWidth>box.clientWidth)box.scrollLeft=flowLastMonth>=8?box.scrollWidth:Math.max(0,box.scrollWidth*(flowLastMonth+1.6)/12-box.clientWidth);}
  function renderHeatmap(year){
    const holder=$("spendingHeatmap");holder.innerHTML="";
    const values=expenses.filter(e=>e.date.startsWith(year)).reduce((o,e)=>(o[e.date]=(o[e.date]||0)+e.price,o),{});
    const max=Math.max(0,...Object.values(values));const start=new Date(Number(year),0,1);
    const offset=(start.getDay()+6)%7;
    for(let i=0;i<offset;i++){const blank=document.createElement("span");blank.className="heat-cell heat-empty";holder.appendChild(blank);}
    const totalDays=Math.round((new Date(Number(year)+1,0,1)-new Date(Number(year),0,1))/86400000);
    for(let i=0;i<totalDays;i++){
      const d=new Date(Number(year),0,i+1),date=localDate(d),amount=values[date]||0,ratio=max?amount/max:0,level=amount===0?0:ratio>.75?4:ratio>.5?3:ratio>.25?2:1;
      const cell=document.createElement("button");cell.type="button";cell.className=`heat-cell heat-level-${level}`;cell.title=`${date}: ${money(amount)}`;cell.setAttribute("aria-label",`${date}, ${money(amount)}. Select this date.`);
      cell.addEventListener("click",()=>{setJournalFilters({date});go("transactions");});
      holder.appendChild(cell);
    }
  }
  function renderDateRangeComparison(event){
    event.preventDefault();
    const aStart=$("rangeAStart").value,aEnd=$("rangeAEnd").value,bStart=$("rangeBStart").value,bEnd=$("rangeBEnd").value;
    if(!validDate(aStart)||!validDate(aEnd)||!validDate(bStart)||!validDate(bEnd)||aStart>aEnd||bStart>bEnd){$("dateRangeResults").innerHTML='<p class="range-error">Please enter valid start and end dates for both periods.</p>';return;}
    const a=expenses.filter(e=>e.date>=aStart&&e.date<=aEnd),b=expenses.filter(e=>e.date>=bStart&&e.date<=bEnd),ta=sum(a),tb=sum(b);
    const days=(s,e)=>Math.round((new Date(e+"T00:00:00")-new Date(s+"T00:00:00"))/86400000)+1;
    const delta=tb===0?(ta===0?0:null):(ta-tb)/tb*100;
    const fmt=(s,e)=>`${new Date(s+"T00:00:00").toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"})} – ${new Date(e+"T00:00:00").toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"})}`;
    const box=$("dateRangeResults");box.innerHTML=`<div class="range-summary"><article><span>Period A · ${fmt(aStart,aEnd)}</span><strong>${money(ta)}</strong><small>${money(ta/days(aStart,aEnd))} per day · ${a.length} entries</small></article><article><span>Period B · ${fmt(bStart,bEnd)}</span><strong>${money(tb)}</strong><small>${money(tb/days(bStart,bEnd))} per day · ${b.length} entries</small></article><article><span>Difference (A vs B)</span><strong>${delta===null?(ta>0?"New activity":"—"):`${delta>0?"+":""}${delta.toFixed(1)}%`}</strong><small>${money(ta-tb)} total difference</small></article></div><h4>Category differences (A − B)</h4><div class="range-category-list"></div>`;
    const list=box.querySelector(".range-category-list");
    categories.forEach(c=>{const av=sum(a.filter(e=>e.category===c.name)),bv=sum(b.filter(e=>e.category===c.name));if(!av&&!bv)return;const row=document.createElement("div");row.className="category-comparison-row";row.innerHTML=`<span>${c.icon} ${escapeHTML(c.name)}</span><span>${money(av)}</span><span class="${av>bv?"change-up":av<bv?"change-down":""}">${av>bv?"+":""}${money(av-bv)}</span>`;list.appendChild(row);});
    if(!list.children.length)list.innerHTML='<p class="chart-subtitle">No spending in either selected period.</p>';
  }
  function renderMonthFilter(){
    const select=$("monthFilter"),current=select.value;const months=[...new Set([...expenses.map(e=>e.date.slice(0,7)),currentMonth(),selectedMonth()])].sort().reverse();select.innerHTML='<option value="">All months</option>';months.forEach(m=>select.add(new Option(new Date(`${m}-01T00:00:00`).toLocaleDateString("en-PH",{month:"long",year:"numeric"}),m)));if(months.includes(current))select.value=current;
  }
  function renderExpenses(){
    const query=$("searchInput").value.trim().toLocaleLowerCase();const category=$("categoryFilter").value;const month=$("monthFilter").value;const sort=$("sortFilter").value;
    const terms=query.split(/\s+/).filter(Boolean);
    let rows=expenses.filter(e=>{
      if(category&&e.category!==category)return false;
      if(month&&!e.date.startsWith(month))return false;
      if(journalDate&&e.date!==journalDate)return false;
      if(journalMethod&&(e.method||NO_METHOD)!==journalMethod)return false;
      if(journalTrip&&e.trip!==journalTrip)return false;
      if(!terms.length)return true;
      const cat=getCategory(e.category);
      const searchable=[e.item,e.notes,e.category,e.method,(tripById(e.trip)||{}).name||"",e.fxCurrency||"",cat.area,cat.icon,e.date,e.date.slice(0,7),e.date.slice(8,10),
        new Date(e.date+"T00:00:00").toLocaleDateString("en-PH",{month:"long",day:"numeric",year:"numeric"}),
        String(e.price),e.price.toFixed(2),money(e.price),String(Math.round(e.price)),e.id].join(" ").toLocaleLowerCase();
      return terms.every(term=>searchable.includes(term));
    });
    rows.sort((a,b)=>sort==="date-asc"?a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt):sort==="price-desc"?b.price-a.price:sort==="price-asc"?a.price-b.price:sort==="item-asc"?a.item.localeCompare(b.item,undefined,{sensitivity:"base"}):sort==="item-desc"?b.item.localeCompare(a.item,undefined,{sensitivity:"base"}):b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
    const tbody=$("expenseRows");tbody.innerHTML="";
    rows.forEach(e=>{
      const c=getCategory(e.category),tr=document.createElement("tr");
      tr.innerHTML=`<td class="cell-date">${escapeHTML(new Date(e.date+"T00:00:00").toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"}))}</td><td class="cell-item" title="${escapeHTML(e.notes)}">${escapeHTML(e.item)}${e.notes?`<div class="chart-subtitle">${escapeHTML(e.notes)}</div>`:""}</td><td class="cell-cat"><span class="category-chip">${c.icon} ${escapeHTML(e.category)}</span>${e.method?`<span class="method-tag">${escapeHTML(e.method)}</span>`:""}${tripById(e.trip)?`<span class="method-tag trip-tag">✈ ${escapeHTML(tripById(e.trip).name)}</span>`:""}</td><td class="amount-col"><strong>${money(e.price)}</strong>${e.fxAmount?`<div class="fx-note">${escapeHTML(fxMoney(e.fxAmount,e.fxCurrency))}</div>`:""}</td><td class="actions-col"><div class="row-actions"><button class="icon-button" type="button" data-repeat="${escapeHTML(e.id)}" aria-label="Add ${escapeHTML(e.item)} again for today" title="Add again for today">↻</button><button class="icon-button" type="button" data-edit="${escapeHTML(e.id)}" aria-label="Edit ${escapeHTML(e.item)}">Edit</button><button class="icon-button" type="button" data-delete="${escapeHTML(e.id)}" aria-label="Delete ${escapeHTML(e.item)}">×</button></div></td>`;
      tbody.appendChild(tr);
    });
    tbody.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editExpense(b.dataset.edit)));
    tbody.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>askDelete(b.dataset.delete)));
    tbody.querySelectorAll("[data-repeat]").forEach(b=>b.addEventListener("click",()=>repeatExpense(b.dataset.repeat)));
    $("emptyState").classList.toggle("hidden",rows.length>0);
    $("filteredSummary").textContent=`Showing ${rows.length} of ${expenses.length} ${expenses.length===1?"entry":"entries"}`;$("filteredTotal").textContent=money(sum(rows));
    $("journalDateChip").classList.toggle("hidden",!journalDate&&!journalMethod&&!journalTrip);
    $("journalDateLabel").textContent=[journalDate?`Only ${longDate(journalDate)}`:"",journalMethod?(journalMethod===NO_METHOD?"No payment method set":`Paid with ${journalMethod}`):"",journalTrip?`Trip: ${(tripById(journalTrip)||{name:"removed"}).name}`:""].filter(Boolean).join(" · ");
  }
  function longDate(date){return new Date(date+"T00:00:00").toLocaleDateString("en-PH",{month:"long",day:"numeric",year:"numeric"});}
  function renderCalendarDay(){
    const list=$("calendarDayList");list.innerHTML="";
    const day=selectedCalendarDate,rows=day?expenses.filter(e=>e.date===day).sort((a,b)=>b.price-a.price):[];
    ["clearCalendarDate","addOnSelectedDayBtn"].forEach(id=>$(id).classList.toggle("hidden",!day));
    $("openDayInJournalBtn").classList.toggle("hidden",!rows.length);
    $("calendarSelection").textContent=!day?"No day selected.":rows.length?`${longDate(day)}: ${rows.length} ${rows.length===1?"entry":"entries"}, ${money(sum(rows))}.`:`${longDate(day)}: nothing recorded.`;
    rows.forEach(e=>{
      const c=getCategory(e.category),row=document.createElement("button");row.type="button";row.className="recent-transaction";
      row.innerHTML=`<span class="recent-category-icon" aria-hidden="true">${c.icon}</span><span class="recent-main"><strong>${escapeHTML(e.item)}</strong><small>${escapeHTML(e.category)}${e.notes?" · "+escapeHTML(e.notes):""}</small></span><strong class="recent-amount">${money(e.price)}</strong><span class="recent-chevron" aria-hidden="true">›</span>`;
      row.setAttribute("aria-label",`Edit ${e.item}, ${money(e.price)}`);
      row.addEventListener("click",()=>editExpense(e.id));list.appendChild(row);
    });
  }
  function renderCalendar(){
    const grid=$("calendarGrid");grid.innerHTML="";$("calendarMonth").value=selectedMonth();
    const today=localDate();
    const month=selectedMonth(),[y,m]=month.split("-").map(Number),first=new Date(y,m-1,1),days=new Date(y,m,0).getDate();
    ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].forEach(day=>{const head=document.createElement("div");head.className="calendar-weekday";head.textContent=day;grid.appendChild(head);});
    const offset=(first.getDay()+6)%7;for(let i=0;i<offset;i++){const blank=document.createElement("div");blank.className="calendar-day calendar-blank";blank.setAttribute("aria-hidden","true");grid.appendChild(blank);}
    const totals=Array(days).fill(0),counts=Array(days).fill(0);expenses.forEach(e=>{if(e.date.startsWith(month)){const d=Number(e.date.slice(8,10))-1;if(d>=0&&d<days){totals[d]+=e.price;counts[d]++;}}});
    for(let d=1;d<=days;d++){
      const date=`${month}-${String(d).padStart(2,"0")}`,cell=document.createElement("button");cell.type="button";cell.className="calendar-day"+(selectedCalendarDate===date?" is-selected":"")+(counts[d-1]?" has-spending":"")+(date===today?" is-today":"");cell.setAttribute("aria-pressed",String(selectedCalendarDate===date));cell.setAttribute("aria-label",`${date}, ${counts[d-1]} expenses, ${money(totals[d-1])}`);
      const number=document.createElement("span");number.className="calendar-day-number";number.textContent=String(d);cell.appendChild(number);
      if(counts[d-1]){const amount=document.createElement("span");amount.className="calendar-day-total";amount.textContent=compactMoney(totals[d-1]);cell.appendChild(amount);const count=document.createElement("span");count.className="calendar-day-count";count.textContent=`${counts[d-1]} ${counts[d-1]===1?"entry":"entries"}`;cell.appendChild(count);}
      cell.addEventListener("click",()=>{selectedCalendarDate=selectedCalendarDate===date?"":date;renderCalendar();});grid.appendChild(cell);
    }
    renderCalendarDay();
  }
  function compactMoney(amount){return new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP",notation:"compact",maximumFractionDigits:1}).format(amount);}
  function renderComparison(){
    const thisMonth=currentMonth(),[y,m]=thisMonth.split("-").map(Number),prevDate=new Date(y,m-2,1),prevMonth=`${prevDate.getFullYear()}-${String(prevDate.getMonth()+1).padStart(2,"0")}`;
    const current=expenses.filter(e=>e.date.startsWith(thisMonth)),previous=expenses.filter(e=>e.date.startsWith(prevMonth));const currentTotal=sum(current),previousTotal=sum(previous);
    const label=date=>new Date(date+"-01T00:00:00").toLocaleDateString("en-PH",{month:"long",year:"numeric"});
    $("previousMonthTotal").textContent=money(previousTotal);$("previousMonthLabel").textContent=label(prevMonth);
    const change=previousTotal===0?(currentTotal===0?0:null):((currentTotal-previousTotal)/previousTotal)*100;
    $("monthChange").textContent=change===null?(currentTotal>0?"New activity":"—"):`${change>0?"+":""}${change.toFixed(1)}%`;
    $("monthChange").classList.toggle("change-up",change!==null&&change>0);$("monthChange").classList.toggle("change-down",change!==null&&change<0);
    $("monthChangeNote").textContent=previousTotal===0?(currentTotal>0?"No spending recorded last month":"No spending in either month"):change>0?"More than the previous month":change<0?"Less than the previous month":"Same total as previous month";
    $("previousDailyAverage").textContent=money(sum(previous)/new Date(y,m-1,0).getDate());
    const holder=$("categoryComparison");holder.innerHTML="";
    categories.forEach(c=>{const now=sum(current.filter(e=>e.category===c.name)),before=sum(previous.filter(e=>e.category===c.name));if(now===0&&before===0)return;const delta=now-before;const row=document.createElement("div");row.className="category-comparison-row";row.innerHTML=`<span>${c.icon} ${escapeHTML(c.name)}</span><span>${money(now)}</span><span class="${delta>0?"change-up":delta<0?"change-down":""}">${delta>0?"+":""}${money(delta)}</span>`;holder.appendChild(row);});
    if(!holder.children.length)holder.innerHTML='<p class="chart-subtitle">Add expenses to see category changes here.</p>';
  }
  function loadCustomViews(){try{const v=JSON.parse(lsGet(KEYS.views)||"[]");return cleanViews(v);}catch(e){return[];}}
  function cleanViews(v){return Array.isArray(v)?v.filter(x=>x&&typeof x.name==="string"&&x.name.trim()&&x.state&&typeof x.state==="object").map(x=>({name:x.name.trim().slice(0,40),state:{query:String(x.state.query||"").slice(0,200),category:String(x.state.category||""),month:String(x.state.month||""),sort:String(x.state.sort||"date-desc")}})).slice(-12):[];}
  function renderSavedViews(){const select=$("savedViewSelect"),value=select.value;select.innerHTML='<option value="">Choose a view…</option><option value="this-month">This month</option><option value="healthcare">Healthcare</option><option value="largest">Largest expenses</option><option value="all">All records</option>';customViews.forEach((v,i)=>select.add(new Option(`★ ${v.name}`,`custom-${i}`)));if([...select.options].some(o=>o.value===value))select.value=value;$("deleteViewBtn").classList.toggle("hidden",!select.value.startsWith("custom-"));}
  function saveCurrentView(){
    const name=prompt("Name this saved view (for example, October healthcare):");if(!name||!name.trim())return;
    const view={name:name.trim().slice(0,40),state:{query:$("searchInput").value,category:$("categoryFilter").value,month:$("monthFilter").value,sort:$("sortFilter").value}};
    customViews=customViews.filter(v=>v.name.toLocaleLowerCase()!==view.name.toLocaleLowerCase());customViews.push(view);customViews=customViews.slice(-12);
    if(!lsSet(KEYS.views,JSON.stringify(customViews))){alert("Could not save this view in browser storage.");return;}
    renderSavedViews();$("savedViewSelect").value=`custom-${customViews.length-1}`;$("deleteViewBtn").classList.remove("hidden");
  }
  function deleteSavedView(){
    const value=$("savedViewSelect").value;if(!value.startsWith("custom-"))return;
    const index=Number(value.slice(7)),view=customViews[index];if(!view)return;
    if(!confirm(`Delete the saved view “${view.name}”? Your expenses are not affected.`))return;
    customViews=customViews.filter((_,i)=>i!==index);lsSet(KEYS.views,JSON.stringify(customViews));
    $("savedViewSelect").value="";renderSavedViews();
  }
  function applySavedView(){
    const value=$("savedViewSelect").value;let state=null;
    if(value.startsWith("custom-"))state=customViews[Number(value.slice(7))]?.state;
    else if(value==="this-month")state={query:"",category:"",month:currentMonth(),sort:"date-desc"};
    else if(value==="healthcare")state={query:"",category:"Medications & Healthcare",month:"",sort:"date-desc"};
    else if(value==="largest")state={query:"",category:"",month:"",sort:"price-desc"};
    else if(value==="all")state={query:"",category:"",month:"",sort:"date-desc"};
    $("deleteViewBtn").classList.toggle("hidden",!value.startsWith("custom-"));
    if(!state)return;
    setJournalFilters({query:state.query||"",category:state.category||"",month:state.month||"",sort:state.sort||"date-desc"});
    $("savedViewSelect").value=value;
  }
  function resetFilters(){ setJournalFilters({sort:"date-desc"});$("deleteViewBtn").classList.add("hidden"); }
  function downloadFile(filename,content,type){
    const standalone=(window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
    if(standalone&&navigator.canShare&&typeof File==="function"){
      // Installed apps on phones cannot always download files; the share sheet can save to Files or send it on.
      try{const file=new File([content],filename,{type:type.split(";")[0]});if(navigator.canShare({files:[file]})){navigator.share({files:[file],title:filename}).catch(()=>{});return;}}catch(e){}
    }
    const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.rel="noopener";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
  }
  function renderBackupMeta(){
    const last=isoStamp(lsGet(KEYS.lastBackup)||""),count=`${expenses.length} ${expenses.length===1?"expense":"expenses"} on this device.`;
    $("backupMeta").textContent=last?`${count} Last backup exported ${new Date(last).toLocaleDateString("en-PH",{month:"long",day:"numeric",year:"numeric"})}.`:`${count} No backup exported from this device yet.`;
  }
  async function buildBackup(){
    const payload={app:"Little Garden Expense Tracker",schemaVersion:1,appVersion:META.version,currency:"PHP",exportedAt:new Date().toISOString(),categories:categoryNames,expenses,...snapshotExtras(),payMe:await payMeForBackup()};
    return {name:`little-garden-expenses-${localDate()}.json`,text:JSON.stringify(payload,null,2),stamp:payload.exportedAt};
  }
  async function exportJSON(){
    const backup=await buildBackup();
    downloadFile(backup.name,backup.text,"application/json;charset=utf-8");
    lsSet(KEYS.lastBackup,backup.stamp);renderBackupMeta();
  }
  /* Save to Files or iCloud (version 2.4): hands the backup to the phone's share sheet, in Safari as well as the installed app.
     iPhone only allows share() straight after a tap. Building the file can outlast that, so when the first try is refused
     the file is kept and a second button sends it at once. */
  const canShareBackup = (() => { try { return !!(navigator.canShare && navigator.share && navigator.canShare({files:[new File(["{}"],"backup.json",{type:"application/json"})]})); } catch(e) { return false; } })();
  let backupReady = null;
  async function shareBackup(){
    $("shareBackupMessage").textContent="Preparing your backup…";$("shareBackupGo").classList.add("hidden");
    const backup=await buildBackup();
    backupReady={file:new File([backup.text],backup.name,{type:"application/json"}),text:backup.text,stamp:backup.stamp};
    sendBackup(true);
  }
  function sendBackup(first){
    const ready=backupReady,msg=$("shareBackupMessage"),again=$("shareBackupGo");if(!ready)return;
    const done=text=>{backupReady=null;again.classList.add("hidden");msg.textContent=text;};
    let sharing;try{sharing=navigator.share({files:[ready.file],title:ready.file.name});}catch(e){sharing=Promise.reject(e);}
    sharing.then(()=>{lsSet(KEYS.lastBackup,ready.stamp);renderBackupMeta();renderHomeNotices();done("Done. If you chose Save to Files, your backup is in the folder you picked.");})
      .catch(err=>{
        if(err&&err.name==="AbortError")done("Nothing was saved. Tap the button to try again.");
        else if(first){again.classList.remove("hidden");msg.textContent="Your backup is ready. Tap “Open the share sheet”, then choose Save to Files.";}
        else{downloadFile(ready.file.name,ready.text,"application/json;charset=utf-8");lsSet(KEYS.lastBackup,ready.stamp);renderBackupMeta();done("Sharing is not available here, so the backup was downloaded instead.");}
      });
  }
  function csvCell(value){const s=String(value??"");return /[",\r\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;}
  function exportCSV(){
    const rows=[["id","date","item","price","category","method","notes","createdAt","updatedAt","trip","foreignAmount","foreignCurrency"],...expenses.map(e=>[e.id,e.date,e.item,e.price.toFixed(2),e.category,e.method,e.notes,e.createdAt,e.updatedAt,(tripById(e.trip)||{}).name||"",e.fxAmount||"",e.fxCurrency||""])];
    downloadFile(`little-garden-expenses-${localDate()}.csv`,"\uFEFF"+rows.map(r=>r.map(csvCell).join(",")).join("\r\n"),"text/csv;charset=utf-8");
  }
  function parseCSV(text){
    const rows=[];let row=[],field="",quoted=false;
    for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}else if(c==='"'&&field==="")quoted=true;else if(c===","){row.push(field);field="";}else if(c==="\n"){row.push(field.replace(/\r$/,""));if(row.some(v=>v!==""))rows.push(row);row=[];field="";}else field+=c;}
    if(quoted)throw new Error("CSV contains an unclosed quoted field.");if(field!==""||row.length){row.push(field.replace(/\r$/,""));if(row.some(v=>v!==""))rows.push(row);}
    if(!rows.length)throw new Error("The CSV file is empty.");
    const headers=rows.shift().map(h=>h.trim().replace(/^\uFEFF/,"").toLowerCase());
    const required=["date","item","price","category"];for(const key of required)if(!headers.includes(key))throw new Error(`CSV is missing the required "${key}" column.`);
    return rows.map((values,i)=>{const obj={};headers.forEach((h,j)=>obj[h]=values[j]??"");
      if(obj.trip){const name=String(obj.trip).trim().toLowerCase(),t=trips.find(x=>x.id===obj.trip||x.name.toLowerCase()===name);obj.trip=t?t.id:"";}   // the CSV holds the trip's name
      const entry=normalizeExpense(obj,i);if(!String(obj.id||"").trim())entry.noId=true;return entry;});
  }

  function initPdfExportControls(){
    refreshYearOptions();
    $("pdfWeekDate").value=localDate();
    $("pdfMonth").value=currentMonth();
    updatePdfPeriodControls();
  }
  function updatePdfPeriodControls(){
    const period=$("pdfPeriod").value;
    $("pdfWeekField").hidden=period!=="week";
    $("pdfMonthField").hidden=period!=="month";
    $("pdfYearField").hidden=period!=="year";
  }
  function isoDate(date){
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
  }
  function shiftDate(date,days){
    const copy=new Date(date.getFullYear(),date.getMonth(),date.getDate());
    copy.setDate(copy.getDate()+days);
    return copy;
  }
  function getPdfDateRange(){
    const period=$("pdfPeriod").value;
    if(period==="week"){
      const raw=$("pdfWeekDate").value;
      if(!validDate(raw))throw new Error("Choose a date within the week you want to export.");
      const d=new Date(`${raw}T00:00:00`);
      const monday=shiftDate(d,-((d.getDay()+6)%7));
      return {period,start:isoDate(monday),end:isoDate(shiftDate(monday,6)),label:`Week of ${monday.toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"})}`};
    }
    if(period==="month"){
      const value=$("pdfMonth").value;
      if(!/^\d{4}-\d{2}$/.test(value))throw new Error("Choose a month to export.");
      const [y,m]=value.split("-").map(Number);
      return {period,start:`${value}-01`,end:isoDate(new Date(y,m,0)),label:new Date(y,m-1,1).toLocaleDateString("en-PH",{month:"long",year:"numeric"})};
    }
    const year=$("pdfYear").value;
    if(!/^\d{4}$/.test(year))throw new Error("Choose a year to export.");
    return {period,start:`${year}-01-01`,end:`${year}-12-31`,label:year};
  }
  function pdfEscape(value){
    return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function pdfDateLabel(value){
    return new Date(`${value}T00:00:00`).toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"});
  }
  function pdfTableRows(rows){
    if(!rows.length)return '<tr><td colspan="4" class="empty-row">No expenses recorded in this period.</td></tr>';
    return rows.map(e=>`<tr><td>${pdfEscape(pdfDateLabel(e.date))}</td><td class="description-cell">${pdfEscape(e.item)}${e.notes?`<small>${pdfEscape(e.notes)}</small>`:""}</td><td>${pdfEscape(e.category)}</td><td class="amount">${money(e.price)}${e.fxAmount?`<small style="display:block;color:#718274">${pdfEscape(fxMoney(e.fxAmount,e.fxCurrency))}</small>`:""}</td></tr>`).join("");
  }
  function pdfBarRows(items,total){
    if(!items.length)return '<p class="muted">No spending to chart for this period.</p>';
    return items.map(item=>`<div class="bar-row"><span class="bar-label">${pdfEscape(item.name)}</span><span class="bar-track"><i style="width:${total?Math.max(0,Math.min(100,item.value/total*100)):0}%"></i></span><strong>${money(item.value)}</strong><small>${total?(item.value/total*100).toFixed(1):"0.0"}%</small></div>`).join("");
  }
  function pdfTrendValues(range,rows){
    let bins=[];
    if(range.period==="year"){
      bins=Array.from({length:12},(_,i)=>({label:new Date(Number(range.start.slice(0,4)),i,1).toLocaleDateString("en-PH",{month:"short"}),start:`${range.start.slice(0,4)}-${String(i+1).padStart(2,"0")}-01`,end:isoDate(new Date(Number(range.start.slice(0,4)),i+1,0))}));
    }else if(range.period==="month"){
      const [y,m]=range.start.split("-").map(Number),days=new Date(y,m,0).getDate();
      const day=n=>`${range.start.slice(0,7)}-${String(n).padStart(2,"0")}`;
      for(let from=1;from<=days;from+=7){const to=Math.min(from+6,days);bins.push({label:from===to?String(from):`${from}–${to}`,start:day(from),end:day(to)});}
    }else{
      const start=new Date(`${range.start}T00:00:00`);
      bins=Array.from({length:7},(_,i)=>{const d=shiftDate(start,i);return {label:d.toLocaleDateString("en-PH",{weekday:"short"}),start:isoDate(d),end:isoDate(d)};});
    }
    const values=bins.map(bin=>({...bin,value:sum(rows.filter(e=>e.date>=bin.start&&e.date<=bin.end))}));
    const max=Math.max(1,...values.map(v=>v.value));
    return values.map(v=>({label:v.label,value:v.value,part:v.value/max}));
  }
  function pdfTrendRows(range,rows){
    return pdfTrendValues(range,rows).map(v=>`<div class="trend-row"><span>${pdfEscape(v.label)}</span><span class="trend-track"><i style="width:${v.part*100}%"></i></span><strong>${money(v.value)}</strong></div>`).join("");
  }
  /* Works out the report once and returns it twice: html for the preview screen, data for the PDF file (js/pdf.js). */
  function buildReport(){
      const range=getPdfDateRange();
      const rows=expenses.filter(e=>e.date>=range.start&&e.date<=range.end).sort((a,b)=>a.date.localeCompare(b.date)||a.item.localeCompare(b.item));
      const total=sum(rows),count=rows.length,average=count?total/count:0;
      const categoryTotals=categories.map(c=>({name:c.name,icon:c.icon,color:c.color,value:sum(rows.filter(e=>e.category===c.name))}));
      const usedCategories=categoryTotals.filter(c=>c.value>0).sort((a,b)=>b.value-a.value);
      const topCategory=usedCategories[0];
      const largest=[...rows].sort((a,b)=>b.price-a.price)[0];
      const categoryTable=categoryTotals.map(c=>`<tr><td><span class="swatch" style="background:${c.color}"></span>${pdfEscape(c.name)}</td><td class="amount">${money(c.value)}</td><td class="amount">${total?(c.value/total*100).toFixed(1):"0.0"}%</td></tr>`).join("");
      const includeCharts=$("pdfIncludeCharts").checked;
      const includeInsights=$("pdfIncludeInsights").checked;
      const visual=$("pdfLayout").value==="visual";
      let comparisonLabel="";
      const durationDays=Math.round((new Date(`${range.end}T00:00:00`)-new Date(`${range.start}T00:00:00`))/86400000)+1;
      let previousStart,previousEnd;
      if(range.period==="month"){
        const [y,m]=range.start.split("-").map(Number),d=new Date(y,m-2,1);
        previousStart=isoDate(d);previousEnd=isoDate(new Date(d.getFullYear(),d.getMonth()+1,0));
        comparisonLabel=d.toLocaleDateString("en-PH",{month:"long",year:"numeric"});
      }else if(range.period==="year"){
        const y=Number(range.start.slice(0,4))-1;previousStart=`${y}-01-01`;previousEnd=`${y}-12-31`;comparisonLabel=String(y);
      }else{
        const d=new Date(`${range.start}T00:00:00`);previousStart=isoDate(shiftDate(d,-7));previousEnd=isoDate(shiftDate(d,-1));comparisonLabel=`${pdfDateLabel(previousStart)} – ${pdfDateLabel(previousEnd)}`;
      }
      const previousTotal=sum(expenses.filter(e=>e.date>=previousStart&&e.date<=previousEnd));
      const change=previousTotal===0?(total===0?0:null):((total-previousTotal)/previousTotal)*100;
      const insightCards=`
        <div class="insight-grid">
          <div class="insight"><span>Top category</span><strong>${topCategory?pdfEscape(topCategory.name):"No spending yet"}</strong><small>${topCategory?money(topCategory.value):"—"}</small></div>
          <div class="insight"><span>Largest transaction</span><strong>${largest?pdfEscape(largest.item):"No transactions"}</strong><small>${largest?`${money(largest.price)} · ${pdfEscape(pdfDateLabel(largest.date))}`:"—"}</small></div>
          <div class="insight"><span>Average per transaction</span><strong>${money(average)}</strong><small>${count} transaction${count===1?"":"s"}</small></div>
          <div class="insight"><span>Compared with previous period</span><strong>${change===null?(total>0?"New activity":"—"):`${change>0?"+":""}${change.toFixed(1)}%`}</strong><small>${pdfEscape(comparisonLabel)} · ${money(previousTotal)}</small></div>
        </div>`;
      const chartSection=includeCharts?`
        <section class="report-section"><h2>${range.period==="week"?"Daily spending":range.period==="month"?"Spending by week of the month":"Monthly spending trend"}</h2><div class="chart-panel">${pdfTrendRows(range,rows)}</div></section>`:"";
      const insightSection=includeInsights?`<section class="report-section"><h2>Spending insights</h2>${insightCards}</section>`:"";
      const categorySection=includeCharts?`
        <section class="report-section"><h2>Category breakdown</h2><div class="two-col">
          <div class="chart-panel">${pdfBarRows(usedCategories,total)}</div>
          <div class="chart-panel"><h3>Category totals</h3><table><thead><tr><th>Category</th><th class="amount">Amount</th><th class="amount">Share</th></tr></thead><tbody>${categoryTable}</tbody><tfoot><tr class="total-row"><td>Total</td><td class="amount">${money(total)}</td><td class="amount">${total?"100.0":"0.0"}%</td></tr></tfoot></table></div>
        </div></section>`:"";
      const incomeRows=income.filter(r=>r.date>=range.start&&r.date<=range.end).sort((a,b)=>a.date.localeCompare(b.date)),received=incomeSum(r=>r.date>=range.start&&r.date<=range.end),kept=Math.round((received-total)*100)/100;
      const incomeSection=incomeRows.length?`
        <section class="report-section"><h2>Income and savings</h2>
          <div class="metrics"><div class="metric"><span>Income received</span><strong>${money(received)}</strong></div><div class="metric"><span>Spent</span><strong>${money(total)}</strong></div><div class="metric"><span>${kept>=0?"Left after spending":"Spent beyond income"}</span><strong>${money(Math.abs(kept))}</strong></div><div class="metric"><span>Savings rate</span><strong>${kept>=0?(kept/received*100).toFixed(1)+"%":"—"}</strong></div></div>
          <table><thead><tr><th>Date</th><th>Source</th><th>Category</th><th class="amount">Amount (PHP)</th></tr></thead><tbody>${incomeRows.map(r=>`<tr><td>${pdfEscape(pdfDateLabel(r.date))}</td><td>${pdfEscape(r.source)}</td><td>${pdfEscape(incomeCat(r.category).name)}</td><td class="amount">${money(r.amount)}</td></tr>`).join("")}</tbody><tfoot><tr class="total-row"><td colspan="3">Total income</td><td class="amount">${money(received)}</td></tr></tfoot></table>
        </section>`:"";
      const htmlDoc=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Little Garden — ${pdfEscape(range.label)} report</title><style>
        :root{--ink:#263e31;--muted:#718274;--deep:#315b43;--leaf:#80a878;--line:#dfe5d8;--sage:#e9f0df}
        *{box-sizing:border-box}body{margin:0;background:#f3f5ef;color:var(--ink);font:10pt/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}
        .report{max-width:1000px;margin:24px auto;padding:30px;background:white;border:1px solid var(--line);box-shadow:0 8px 30px #243d2b12}
        .masthead{display:flex;justify-content:space-between;align-items:flex-start;gap:24px;border-bottom:2px solid var(--deep);padding-bottom:16px;margin-bottom:20px}
        .brandline{display:flex;gap:12px;align-items:center}.leaf{width:42px;height:42px;border-radius:14px;background:var(--sage);display:grid;place-items:center;font-size:24px;color:var(--deep)}
        h1{font:700 25pt/1.1 Georgia,serif;margin:0 0 4px}.subtitle{color:var(--muted);font-size:10pt}.period{text-align:right;min-width:180px}.period strong{display:block;font-size:15pt}.period span{display:block;color:var(--muted);margin-top:4px}
        .visual .masthead{background:linear-gradient(110deg,#f0f5e8,#fffdf7);padding:22px;border:1px solid var(--line);border-radius:16px}
        .visual h1{color:var(--deep)}.eyebrow{font-size:8pt;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:700;margin:0 0 6px}
        h2{font-size:14pt;margin:0 0 12px}h3{font-size:11pt;margin:0 0 8px}
        .metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:18px 0 24px}.metric{border:1px solid var(--line);background:#fbfcf8;border-radius:10px;padding:13px}.metric span{display:block;color:var(--muted);font-size:8.5pt}.metric strong{display:block;font-size:16pt;margin-top:5px;overflow-wrap:anywhere}
        .visual .metric{background:linear-gradient(145deg,#fbfcf8,#f1f5e9);border-radius:13px}.report-section{margin:22px 0;break-inside:auto}.report-section h2{padding-bottom:7px;border-bottom:1px solid var(--line)}
        .two-col{display:grid;grid-template-columns:1fr 1fr;gap:18px}.chart-panel{border:1px solid var(--line);border-radius:10px;padding:14px}.bar-row{display:grid;grid-template-columns:minmax(130px,1.4fr) minmax(90px,2fr) auto 48px;gap:9px;align-items:center;margin:8px 0;font-size:9pt}.bar-label{overflow-wrap:anywhere}.bar-track,.trend-track{height:9px;background:#edf1e9;border-radius:99px;overflow:hidden}.bar-track i,.trend-track i{display:block;height:100%;background:var(--leaf);border-radius:99px}.bar-row strong,.trend-row strong{white-space:nowrap;font-size:8.5pt}.bar-row small{text-align:right;color:var(--muted)}
        .trend-row{display:grid;grid-template-columns:54px minmax(60px,1fr) auto;gap:10px;align-items:center;margin:7px 0;font-size:9pt}.trend-track i{background:var(--deep)}
        .insight-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.insight{border:1px solid var(--line);border-radius:10px;padding:12px;background:#fbfcf8;break-inside:avoid}.insight span,.insight small{display:block;color:var(--muted);font-size:8.5pt}.insight strong{display:block;margin:4px 0;overflow-wrap:anywhere}
        table{width:100%;border-collapse:collapse;font-size:8.5pt}th,td{padding:8px 9px;border:1px solid var(--line);text-align:left;vertical-align:top}th{background:#e9f0df;color:#284c37;font-weight:700}thead{display:table-header-group}.amount{text-align:right;white-space:nowrap}.swatch{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:7px}.description-cell{min-width:160px}.description-cell small{display:block;color:var(--muted);margin-top:3px;white-space:pre-wrap}.empty-row{text-align:center;color:var(--muted);padding:20px}
        .total-row td{font-weight:700;background:#f3f6ef}.notes{font-size:8.5pt;color:var(--muted);margin-top:18px}.footer{border-top:1px solid var(--line);margin-top:24px;padding-top:10px;color:var(--muted);font-size:8pt;display:flex;justify-content:space-between;gap:12px}
        .visual .report-section h2{color:var(--deep)}.spreadsheet .masthead{padding-bottom:12px}.spreadsheet .metrics{gap:0;border:1px solid var(--line)}.spreadsheet .metric{border-radius:0;border:0;border-right:1px solid var(--line);background:#f4f7f1}.spreadsheet .metric:last-child{border-right:0}
        @page{size:auto;margin:13mm}
        @media print{body{background:white;font-size:9pt}.report{max-width:none;margin:0;padding:0;border:0;box-shadow:none}.metrics{grid-template-columns:repeat(4,minmax(0,1fr))}.report-section{break-inside:auto}.chart-panel,.insight,.metric{break-inside:avoid}table{page-break-inside:auto}tr{break-inside:avoid;page-break-inside:avoid}thead{display:table-header-group}.masthead{break-inside:avoid}.footer{break-inside:avoid}a{color:inherit;text-decoration:none}}
        @media screen and (max-width:640px){.report{margin:0;padding:16px;border:0}.masthead{display:block}.period{text-align:left;margin-top:14px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.spreadsheet .metric:nth-child(2n){border-right:0}.spreadsheet .metric:nth-child(n+3){border-top:1px solid var(--line)}.two-col{grid-template-columns:1fr}.bar-row{grid-template-columns:minmax(90px,1fr) minmax(50px,1fr) auto}.bar-row small{display:none}table{font-size:8pt}th,td{padding:6px 5px}.description-cell{min-width:120px}}
        </style></head><body><main class="report ${visual?"visual":"spreadsheet"}">
        <header class="masthead"><div class="brandline"><div class="leaf">❀</div><div><p class="eyebrow">Little Garden · Expense Tracker</p><h1>${visual?"Spending in Bloom":"Expense Report"}</h1><div class="subtitle">${visual?"A thoughtful look at your money":"Personal spending statement"}</div></div></div><div class="period"><strong>${pdfEscape(range.label)}</strong><span>${pdfEscape(pdfDateLabel(range.start))} – ${pdfEscape(pdfDateLabel(range.end))}</span><span>Generated ${pdfEscape(new Date().toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"}))}</span></div></header>
        <div class="metrics"><div class="metric"><span>Total spent</span><strong>${money(total)}</strong></div><div class="metric"><span>Transactions</span><strong>${count}</strong></div><div class="metric"><span>Days with expenses</span><strong>${new Set(rows.map(e=>e.date)).size}</strong></div><div class="metric"><span>Average per transaction</span><strong>${money(average)}</strong></div></div>
        ${incomeSection}${categorySection}${chartSection}${insightSection}
        <section class="report-section"><h2>All transactions <span class="subtitle">(${count})</span></h2><table><thead><tr><th>Date</th><th>Description / notes</th><th>Category</th><th class="amount">Amount (PHP)</th></tr></thead><tbody>${pdfTableRows(rows)}</tbody><tfoot><tr class="total-row"><td colspan="3">Total for selected period</td><td class="amount">${money(total)}</td></tr></tfoot></table></section>
        <p class="notes">Amounts are shown in Philippine pesos (PHP). This report includes all saved transactions dated within the selected period. Your records remain stored locally in your browser.</p><footer class="footer"><span>Little Garden · Better spending, brighter days.</span><span>${pdfEscape(range.start)} to ${pdfEscape(range.end)}</span></footer>
        </main></body></html>`;
      const share=v=>`${total?(v/total*100).toFixed(1):"0.0"}%`;
      const data={visual,title:visual?"Spending in Bloom":"Expense Report",subtitle:visual?"A thoughtful look at your money":"Personal spending statement",label:range.label,start:range.start,end:range.end,
        dates:`${pdfDateLabel(range.start)} – ${pdfDateLabel(range.end)}`,generated:`Generated ${pdfDateLabel(localDate())}`,total:money(total),
        metrics:[["Total spent",money(total)],["Transactions",String(count)],["Days with expenses",String(new Set(rows.map(e=>e.date)).size)],["Average per transaction",money(average)]],
        income:incomeRows.length?{metrics:[["Income received",money(received)],["Spent",money(total)],[kept>=0?"Left after spending":"Spent beyond income",money(Math.abs(kept))],["Savings rate",kept>=0?(kept/received*100).toFixed(1)+"%":"—"]],rows:incomeRows.map(r=>[pdfDateLabel(r.date),r.source,incomeCat(r.category).name,money(r.amount)]),total:money(received)}:null,
        categories:includeCharts?usedCategories.map(c=>({name:c.name,color:c.color,part:total?c.value/total:0,amount:money(c.value),share:share(c.value)})):null,
        trend:includeCharts?{title:range.period==="week"?"Daily spending":range.period==="month"?"Spending by week of the month":"Monthly spending trend",unit:range.period==="week"?"Day":range.period==="month"?"Days":"Month",rows:pdfTrendValues(range,rows).map(v=>({label:v.label,part:v.part,amount:money(v.value)}))}:null,
        insights:includeInsights?[["Top category",topCategory?topCategory.name:"No spending yet",topCategory?money(topCategory.value):"—"],["Largest transaction",largest?largest.item:"No transactions",largest?`${money(largest.price)} · ${pdfDateLabel(largest.date)}`:"—"],["Average per transaction",money(average),`${count} transaction${count===1?"":"s"}`],["Compared with previous period",change===null?(total>0?"New activity":"—"):`${change>0?"+":""}${change.toFixed(1)}%`,`${comparisonLabel} · ${money(previousTotal)}`]]:null,
        rows:rows.map(e=>[pdfDateLabel(e.date),{s:e.item,small:e.notes},e.category,{s:money(e.price),small:e.fxAmount?fxMoney(e.fxAmount,e.fxCurrency):""}])};
      const stamp=range.period==="year"?range.label:range.period==="month"?range.start.slice(0,7):`week-of-${range.start}`;
      return {html:htmlDoc,data,label:range.label,name:`little-garden-report-${stamp}.pdf`};
  }
  /* PDF report (version 2.13.1): a real file made on the device. Phones and tablets get the share sheet, computers a download.
     Never use window.open or a print dialog as the way out of here: an installed iPhone app has no close button on a new window. */
  const canSharePdf = (() => { try { return !!(navigator.canShare && navigator.share && !window.matchMedia("(hover: hover) and (pointer: fine)").matches && navigator.canShare({files:[new File(["%PDF"],"report.pdf",{type:"application/pdf"})]})); } catch(e) { return false; } })();
  let pdfReport = null;
  function pdfSay(text){ $("pdfExportMessage").textContent=text;const m=$("pdfViewerMessage");if(m)m.textContent=text; }
  function sendPdf(fromPreview){
    pdfSay("");
    try{
      const report=fromPreview&&pdfReport||buildReport(),file=new File([LittleGardenPdf.build(report.data)],report.name,{type:"application/pdf"});
      const download=()=>{const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=report.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);pdfSay(`Saved as ${report.name}.`);};
      if(!canSharePdf){download();return;}
      // share() has to follow the tap directly, so everything above is synchronous
      let sharing;try{sharing=navigator.share({files:[file]});}catch(e){sharing=Promise.reject(e);}
      sharing.then(()=>pdfSay("Done. Your PDF was shared or saved."))
        .catch(err=>pdfSay(err&&err.name==="AbortError"?"Nothing was shared. Tap Share PDF to try again.":"The share sheet did not open. Please tap Share PDF once more."));
    }catch(err){pdfSay(err.message||"Could not prepare the PDF report.");}
  }
  /* Preview inside the app, with Close always in reach. A <dialog> keeps the focus inside and closes with Escape. */
  function pdfViewer(){
    let v=$("pdfViewer");if(v)return v;
    v=document.createElement("dialog");v.id="pdfViewer";v.className="pdf-viewer";v.setAttribute("aria-labelledby","pdfViewerTitle");
    v.innerHTML=`<div class="pdf-viewer__bar"><button class="pdf-viewer__btn" id="pdfViewerClose" type="button">✕ Close</button><h2 id="pdfViewerTitle"></h2><button class="pdf-viewer__btn pdf-viewer__btn--go" id="pdfViewerShare" type="button">${canSharePdf?"Share PDF":"Save PDF"}</button></div><p class="pdf-viewer__msg" id="pdfViewerMessage" role="status" aria-live="polite"></p><iframe class="pdf-viewer__page" title="Report preview" sandbox="allow-same-origin"></iframe>`;
    document.body.appendChild(v);
    $("pdfViewerClose").addEventListener("click",()=>v.close());
    $("pdfViewerShare").addEventListener("click",()=>sendPdf(true));
    v.addEventListener("keydown",e=>e.stopPropagation());   // the app's own shortcuts stay quiet behind it
    v.addEventListener("close",()=>{document.body.classList.remove("pdf-viewer-open");v.querySelector("iframe").srcdoc="";pdfReport=null;});
    v.querySelector("iframe").addEventListener("load",e=>{const doc=e.target.contentDocument;if(doc)doc.addEventListener("keydown",k=>{if(k.key==="Escape"&&v.open)v.close();});});
    window.addEventListener("hashchange",()=>{if(v.open)v.close();});
    return v;
  }
  function previewPdf(){
    try{
      const report=buildReport(),v=pdfViewer();pdfReport=report;pdfSay("");
      $("pdfViewerTitle").textContent=report.label;v.querySelector("iframe").srcdoc=report.html;
      document.body.classList.add("pdf-viewer-open");v.showModal();
    }catch(err){document.body.classList.remove("pdf-viewer-open");pdfSay(err.message||"Could not prepare the PDF report.");}
  }

  async function importFile(event){
    const file=event.target.files?.[0];if(!file)return;const message=$("importMessage");message.textContent="";
    try{
      if(file.size>15*1024*1024)throw new Error("File is larger than 15 MB. Please use a smaller backup.");
      const text=await file.text();let imported,extras=null;
      if(file.name.toLowerCase().endsWith(".csv")||file.type==="text/csv")imported=parseCSV(text);
      else{
        let parsed;try{parsed=JSON.parse(text);}catch(e){throw new Error("This file is not a Little Garden JSON backup or a CSV.");}
        const list=Array.isArray(parsed)?parsed:parsed?.expenses;
        if(!Array.isArray(list))throw new Error("JSON backup should contain an expenses array.");
        imported=list.map((e,i)=>normalizeExpense(e,i));
        if(parsed&&!Array.isArray(parsed))extras=parsed;
      }
      const merge=$("importMode").value==="merge";
      if(!merge&&expenses.length&&!confirm(`Replace all ${expenses.length} ${expenses.length===1?"record":"records"} on this device with the ${imported.length} in this file? You can undo this afterwards with “Undo last import”.`)){message.textContent="Import cancelled. Nothing was changed.";message.style.color="";return;}
      const unique=new Map();
      if(merge)expenses.forEach(e=>unique.set(e.id,e));
      // Rows that came without an ID (a spreadsheet CSV) are matched on their content, so importing the same file twice does not double the records.
      const sameAs=e=>[e.date,e.item,e.price.toFixed(2),e.category,e.notes].join("\u0001");   // method is left out on purpose: old CSVs have none
      const known=new Set([...unique.values()].map(sameAs));
      let added=0,updated=0,skipped=0;
      imported.forEach(e=>{
        const noId=e.noId;delete e.noId;
        if(noId&&known.has(sameAs(e))){skipped++;return;}
        if(unique.has(e.id))updated++;else added++;
        unique.set(e.id,e);known.add(sameAs(e));
      });
      const result=[...unique.values()];
      if(result.length>100000)throw new Error("Import would exceed 100,000 records.");
      const previous=expenses;
      const snapshotSaved=lsSet(KEYS.importUndo,JSON.stringify({saved:new Date().toISOString(),expenses:previous,...snapshotExtras()}));
      expenses=result;
      if(!saveExpenses()){expenses=previous;return;}
      if(extras)applyImportedExtras(extras,merge);
      renderAll();
      const payCount=extras&&extras.payMe?await applyImportedPayMe(extras.payMe,merge):0;
      const parts=[`${added} added`];if(updated)parts.push(`${updated} updated`);if(skipped)parts.push(`${skipped} already here`);if(payCount)parts.push(`${payCount} Pay me ${payCount===1?"account":"accounts"} restored`);
      message.textContent=merge?`Import finished: ${parts.join(", ")}.`:`Replaced your records with ${result.length} from the file.${payCount?` ${payCount} Pay me ${payCount===1?"account":"accounts"} restored.`:""}`;
      if(!snapshotSaved)message.textContent+=" There was not enough browser storage to keep an undo copy.";
      message.style.color="var(--deep)";
    }catch(err){message.textContent=`Import failed: ${err.message}`;message.style.color="#a84943";}
    finally{event.target.value="";renderUndoImport();}
  }
  function renderUndoImport(){$("undoImportBtn").classList.toggle("hidden",lsGet(KEYS.importUndo)===null);}
  function undoImport(){
    let snap=null;try{snap=JSON.parse(lsGet(KEYS.importUndo));}catch(e){}
    const message=$("importMessage");
    if(!snap||!Array.isArray(snap.expenses)){lsDel(KEYS.importUndo);renderUndoImport();return;}
    if(!confirm(`Go back to the ${snap.expenses.length} ${snap.expenses.length===1?"record":"records"} you had before the last import? Anything added since then will be removed.`))return;
    const previous=expenses;
    try{expenses=snap.expenses.map((e,i)=>normalizeExpense(e,i));}catch(e){expenses=previous;message.textContent="The undo copy could not be read.";message.style.color="#a84943";return;}
    if(!saveExpenses()){expenses=previous;return;}
    customViews=cleanViews(snap.savedViews);
    if("budgets" in snap)budgets=cleanBudgets(snap.budgets);
    if("recurring" in snap)recurring=cleanRecurring(snap.recurring);
    if("income" in snap)income=cleanIncome(snap.income);
    if("methods" in snap)METHODS=cleanMethods(snap.methods);
    if("trips" in snap)trips=cleanTrips(snap.trips);
    if("subscriptions" in snap)subs=cleanSubs(snap.subscriptions);
    saveExtras();
    lsDel(KEYS.importUndo);renderAll();renderUndoImport();
    message.textContent="Import undone. Your earlier records are back.";message.style.color="var(--deep)";
  }


  /* =====================================================================================
     Version 2.1: budget, recurring expenses, income, description suggestions, backup reminder.
     Each lives under its own storage key and travels in the JSON backup.
     ===================================================================================== */
  function readJSON(key){ try { return JSON.parse(lsGet(key)); } catch(e) { return null; } }
  function cleanAmount(value){ const n=Math.round(Number(value)*100)/100; return Number.isFinite(n)&&n>0&&n<=999999999 ? n : 0; }
  function cleanBudgets(v){
    const out={overall:0,categories:{}};
    if(!v||typeof v!=="object")return out;
    out.overall=cleanAmount(v.overall);
    if(v.categories&&typeof v.categories==="object")categoryNames.forEach(name=>{const n=cleanAmount(v.categories[name]);if(n)out.categories[name]=n;});
    return out;
  }
  // freq: monthly (day) | weekly (weekday 0-6) | quarterly (day, month = a month it falls in) | yearly (day, month).
  // `done` is the period already handled: "YYYY-MM", or the Monday "YYYY-MM-DD" of the week for weekly ones.
  function cleanRecurring(v){
    if(!Array.isArray(v))return [];
    const seen=new Set();
    return v.map(r=>{
      if(!r||typeof r!=="object")return null;
      const item=String(r.item||"").trim().slice(0,120),price=cleanAmount(r.price);
      const freq=Object.prototype.hasOwnProperty.call(FREQS,r.freq)?r.freq:"monthly";
      let day=Math.round(Number(r.day));const weekday=Math.round(Number(r.weekday)),month=Math.round(Number(r.month));
      if(!item||!price||!categoryNames.includes(r.category))return null;
      if(freq==="weekly"){if(!(weekday>=0&&weekday<=6))return null;day=1;}
      else if(!(day>=1&&day<=31))return null;
      if((freq==="quarterly"||freq==="yearly")&&!(month>=1&&month<=12))return null;
      let id=String(r.id||makeId()).slice(0,80);if(seen.has(id))id=makeId();seen.add(id);
      const done=String(r.done||r.doneMonth||"");   // doneMonth: the name used before version 2.4
      const out={id,item,price,category:r.category,method:cleanMethod(r.method),freq,day,done:/^\d{4}-\d{2}(-\d{2})?$/.test(done)?done:""};
      if(freq==="weekly")out.weekday=weekday;
      if(freq==="quarterly"||freq==="yearly")out.month=month;
      return out;
    }).filter(Boolean).slice(0,100);
  }
  function cleanIncome(v){
    if(!Array.isArray(v))return [];
    const seen=new Set();
    return v.map(r=>{
      if(!r||typeof r!=="object")return null;
      const typed=String(r.source||"").trim().slice(0,120),amount=cleanAmount(r.amount);
      const category=INCOME_CATEGORIES.some(c=>c.name===r.category)?r.category:(typed?guessIncomeCat(typed):"");
      const source=typed||category;
      if(!source||!amount||!validDate(r.date))return null;
      let id=String(r.id||makeId()).slice(0,80);if(seen.has(id))id=makeId();seen.add(id);
      return {id,date:r.date,source,category,amount};
    }).filter(Boolean).slice(0,20000);
  }
  const snapshotExtras = () => ({savedViews:customViews,budgets,recurring,income,methods:METHODS,trips,subscriptions:subs});
  const incomeSum = test => Math.round(income.filter(test).reduce((n,r)=>n+Math.round(r.amount*100),0))/100;
  function saveExtras(){
    return [lsSet(KEYS.views,JSON.stringify(customViews)),lsSet(KEYS.budgets,JSON.stringify(budgets)),lsSet(KEYS.recurring,JSON.stringify(recurring)),lsSet(KEYS.income,JSON.stringify(income)),lsSet(KEYS.methods,JSON.stringify(METHODS)),lsSet(KEYS.trips,JSON.stringify(trips)),lsSet(KEYS.subs,JSON.stringify(subs))].every(Boolean);
  }
  // A backup made before version 2.1 has no budget, recurring or income section: whatever is missing from the file is left as it is.
  function applyImportedExtras(file,merge){
    const byId=(mine,theirs)=>{const map=new Map();if(merge)mine.forEach(x=>map.set(x.id,x));theirs.forEach(x=>map.set(x.id,x));return [...map.values()];};
    if(Array.isArray(file.savedViews)){
      const views=cleanViews(file.savedViews),names=new Set(views.map(v=>v.name.toLocaleLowerCase()));
      customViews=(merge?[...customViews.filter(v=>!names.has(v.name.toLocaleLowerCase())),...views]:views).slice(-12);
    }
    if(file.budgets&&typeof file.budgets==="object"){
      const theirs=cleanBudgets(file.budgets);
      budgets=merge?{overall:budgets.overall||theirs.overall,categories:{...theirs.categories,...budgets.categories}}:theirs;   // on merge, limits already set here win
    }
    if(Array.isArray(file.recurring))recurring=cleanRecurring(byId(recurring,cleanRecurring(file.recurring)));
    if(Array.isArray(file.income))income=cleanIncome(byId(income,cleanIncome(file.income)));
    if(Array.isArray(file.methods)){const theirs=cleanMethods(file.methods);METHODS=merge?cleanMethods([...METHODS,...theirs]):theirs;}
    if(Array.isArray(file.trips))trips=cleanTrips(byId(trips,cleanTrips(file.trips)));
    if(Array.isArray(file.subscriptions))subs=cleanSubs(byId(subs,cleanSubs(file.subscriptions)));
    saveExtras();
  }

  /* ----- Description suggestions: past descriptions, newest first; picking one fills the category and payment method ----- */
  function renderSuggestions(){
    itemLookup=new Map();
    [...expenses].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)).forEach(e=>{
      const key=e.item.toLocaleLowerCase();
      if(!itemLookup.has(key))itemLookup.set(key,{item:e.item,category:e.category,method:e.method});
    });
    const list=$("itemSuggestions");list.innerHTML="";
    [...itemLookup.values()].slice(0,150).forEach(x=>{const o=document.createElement("option");o.value=x.item;list.appendChild(o);});
  }
  function applySuggestion(){
    if($("expenseId").value)return;   // never change the category of an expense being edited
    const hit=itemLookup.get($("expenseItem").value.trim().toLocaleLowerCase());
    if(!hit)return;
    if(!categoryTouched)$("expenseCategory").value=hit.category;
    if(!methodTouched&&hit.method)$("expenseMethod").value=hit.method;
  }

  /* ----- Budget ----- */
  function budgetBar(label,spent,limit){
    const ratio=limit?spent/limit:0,state=ratio>1?"over":ratio>=.8?"near":"ok",left=Math.round((limit-spent)*100)/100;
    const now=new Date(),daysLeft=new Date(now.getFullYear(),now.getMonth()+1,0).getDate()-now.getDate()+1;
    const perDay=left>0?` · about ${money(left/daysLeft)} a day for the ${daysLeft===1?"last day":`${daysLeft} days left`}`:"";
    const note=left<0?`${money(-left)} over`:state==="near"?`Getting close: ${money(left)} left${perDay}`:`${money(left)} left${perDay}`;
    return `<div class="budget-row budget-${state}"><div class="budget-row-head"><span class="budget-row-label">${label}</span><span class="budget-row-figures">${money(spent)} of ${money(limit)}</span></div><div class="budget-track" role="img" aria-label="${Math.round(ratio*100)} percent of the limit used"><i style="width:${Math.min(100,ratio*100).toFixed(1)}%"></i></div><span class="budget-row-note">${note}</span></div>`;
  }
  function renderBudgetHome(){
    const month=currentMonth(),rows=expenses.filter(e=>e.date.startsWith(month)),spent=sum(rows);
    const earned=Math.round(income.filter(r=>r.date.startsWith(month)).reduce((n,r)=>n+Math.round(r.amount*100),0))/100;
    let html="";
    if(budgets.overall)html+=budgetBar("<strong>Total</strong>",spent,budgets.overall);
    categories.forEach(c=>{const limit=budgets.categories[c.name];if(limit)html+=budgetBar(`${c.icon} ${escapeHTML(c.name)}`,sum(rows.filter(e=>e.category===c.name)),limit);});
    if(earned){const left=Math.round((earned-spent)*100)/100;html+=`<p class="budget-income">Income this month ${money(earned)} · <strong class="${left<0?"change-up":"change-down"}">${left>=0?`${money(left)} left after spending`:`${money(-left)} more spent than received`}</strong></p>`;}
    if(!html)html='<p class="chart-subtitle">No budget yet. Set a monthly total or a limit for any category, and your progress shows here.</p>';
    $("budgetHome").innerHTML=html;
  }
  function fillBudgetForm(force){
    if(!force&&$("budgetForm").contains(document.activeElement))return;   // do not overwrite what she is typing
    $("budgetOverall").value=budgets.overall||"";
    categories.forEach((c,i)=>{$(`budgetCat${i}`).value=budgets.categories[c.name]||"";});
  }
  function saveBudgetForm(event){
    event.preventDefault();
    const next={overall:$("budgetOverall").value,categories:{}};
    categories.forEach((c,i)=>{next.categories[c.name]=$(`budgetCat${i}`).value;});
    budgets=cleanBudgets(next);
    const saved=lsSet(KEYS.budgets,JSON.stringify(budgets));
    fillBudgetForm(true);renderBudgetHome();
    const count=Object.keys(budgets.categories).length+(budgets.overall?1:0);
    $("budgetMessage").textContent=!saved?"Could not save the budget in browser storage.":count?`Budget saved: ${count} ${count===1?"limit":"limits"}.`:"No limits set.";
  }

  /* ----- Recurring expenses ----- */
  // The period a recurring item is due in right now, or null when it is not due (a yearly bill in another month).
  function duePeriod(r){
    const now=new Date(),y=now.getFullYear(),m=now.getMonth()+1;
    if(r.freq==="weekly"){const monday=shiftDate(now,-((now.getDay()+6)%7));return {key:isoDate(monday),date:isoDate(shiftDate(monday,(r.weekday+6)%7))};}
    if(r.freq==="quarterly"&&((m-r.month)%3+3)%3!==0)return null;
    if(r.freq==="yearly"&&m!==r.month)return null;
    return {key:currentMonth(),date:`${currentMonth()}-${String(Math.min(r.day,new Date(y,m,0).getDate())).padStart(2,"0")}`};
  }
  function recurLabel(r){
    if(r.freq==="weekly")return `Every ${WEEKDAYS[r.weekday]}`;
    if(r.freq==="quarterly")return `Every 3 months (${[0,3,6,9].map(k=>MONTH_NAMES[(r.month-1+k)%12]).join(", ")}), day ${r.day}`;
    if(r.freq==="yearly")return `Every ${MONTH_NAMES[r.month-1]} ${r.day}`;
    return `Day ${r.day}`;
  }
  const shortDate = date => new Date(date+"T00:00:00").toLocaleDateString("en-PH",{month:"short",day:"numeric"});
  function saveRecurring(){return lsSet(KEYS.recurring,JSON.stringify(recurring));}
  function syncRecurringFields(){
    const f=$("recurringFreq").value;
    $("recurringDayField").classList.toggle("hidden",f==="weekly");
    $("recurringWeekdayField").classList.toggle("hidden",f!=="weekly");
    $("recurringMonthField").classList.toggle("hidden",f!=="quarterly"&&f!=="yearly");
    $("recurringMonthLabel").textContent=f==="quarterly"?"A month it falls in":"Month";
  }
  function renderDue(){
    const due=recurring.map(r=>({r,p:duePeriod(r)})).filter(x=>x.p&&x.r.done!==x.p.key).sort((a,b)=>a.p.date.localeCompare(b.p.date)),list=$("dueList");
    $("duePanel").classList.toggle("hidden",!due.length);list.innerHTML="";
    due.forEach(({r,p})=>{
      const c=getCategory(r.category),row=document.createElement("div");row.className="recent-transaction due-row";
      row.innerHTML=`<span class="recent-category-icon" aria-hidden="true">${c.icon}</span><span class="recent-main"><strong>${escapeHTML(r.item)}</strong><small>${escapeHTML(shortDate(p.date))} · ${escapeHTML(r.category)}${r.method?" · "+escapeHTML(r.method):""}</small></span><strong class="recent-amount">${money(r.price)}</strong><span class="due-actions"><button class="button button-primary" type="button" data-due-add aria-label="Add ${escapeHTML(r.item)} now">Add</button><button class="button button-quiet" type="button" data-due-skip aria-label="Skip ${escapeHTML(r.item)} this time">Skip</button></span>`;
      row.querySelector("[data-due-add]").addEventListener("click",()=>addRecurringNow(r.id));
      row.querySelector("[data-due-skip]").addEventListener("click",()=>{r.done=p.key;saveRecurring();renderDue();renderRecurringList();});
      list.appendChild(row);
    });
  }
  function addRecurringNow(id){
    const r=recurring.find(x=>x.id===id),p=r&&duePeriod(r);if(!p||r.done===p.key)return;
    let entry;try{entry=normalizeExpense({date:p.date,item:r.item,price:r.price,category:r.category,method:r.method});}catch(e){return;}
    const previous=expenses;expenses=[...expenses,entry];
    if(!saveExpenses()){expenses=previous;return;}
    r.done=p.key;saveRecurring();renderAll();
    $("formMessage").textContent=`Added “${r.item}” for ${shortDate(entry.date)}.`;
    showUndoToast(`Added “${r.item}” for ${shortDate(entry.date)}.`,false);
  }
  function addRecurring(event){
    event.preventDefault();
    const list=cleanRecurring([{item:$("recurringItem").value,price:$("recurringPrice").value,category:$("recurringCategory").value,method:$("recurringMethod").value,freq:$("recurringFreq").value,day:$("recurringDay").value,weekday:$("recurringWeekday").value,month:$("recurringMonth").value}]);
    if(!list.length){$("recurringMessage").textContent="Check the description, the price and the day (1 to 31).";return;}
    recurring=[...recurring,list[0]].slice(-100);
    if(!saveRecurring()){$("recurringMessage").textContent="Could not save in browser storage.";return;}
    $("recurringForm").reset();$("recurringDay").value="1";$("recurringWeekday").value="1";$("recurringMonth").value=String(new Date().getMonth()+1);syncRecurringFields();
    renderDue();renderRecurringList();$("recurringMessage").textContent=`“${list[0].item}” will wait on Home ${({monthly:"each month",weekly:"each week",quarterly:"every 3 months",yearly:"once a year"})[list[0].freq]}.`;
  }
  function renderRecurringList(){
    const list=$("recurringList");list.innerHTML="";
    const order={weekly:0,monthly:1,quarterly:2,yearly:3};
    [...recurring].sort((a,b)=>order[a.freq]-order[b.freq]||(a.month||0)-(b.month||0)||a.day-b.day).forEach(r=>{
      const c=getCategory(r.category),p=duePeriod(r),row=document.createElement("div");row.className="recent-transaction due-row";
      row.innerHTML=`<span class="recent-category-icon" aria-hidden="true">${c.icon}</span><span class="recent-main"><strong>${escapeHTML(r.item)}</strong><small>${escapeHTML(recurLabel(r))} · ${escapeHTML(r.category)}${r.method?" · "+escapeHTML(r.method):""}${p&&r.done===p.key?(r.freq==="weekly"?" · done for this week":" · done for this month"):""}</small></span><strong class="recent-amount">${money(r.price)}</strong><span class="due-actions"><button class="icon-button" type="button" aria-label="Remove the recurring expense ${escapeHTML(r.item)}">×</button></span>`;
      row.querySelector("button").addEventListener("click",()=>{
        if(!confirm(`Remove the recurring expense “${r.item}”? Expenses already recorded stay.`))return;
        recurring=recurring.filter(x=>x.id!==r.id);saveRecurring();renderDue();renderRecurringList();
      });
      list.appendChild(row);
    });
  }

  /* ----- Income ----- */
  function addIncome(event){
    event.preventDefault();
    const list=cleanIncome([{date:$("incomeDate").value,source:$("incomeSource").value,category:$("incomeCategory").value,amount:$("incomeAmount").value}]);
    if(!list.length){$("incomeMessage").textContent="Check the date, the category and the amount.";return;}
    const previous=income;income=[...income,list[0]];
    if(!lsSet(KEYS.income,JSON.stringify(income))){income=previous;$("incomeMessage").textContent="Could not save in browser storage.";return;}
    const keepCat=list[0].category;
    $("incomeForm").reset();$("incomeDate").value=localDate();$("incomeCategory").value=keepCat;
    renderIncomeList();renderBudgetHome();$("incomeMessage").textContent="Income added.";
  }
  function fillIncomeCategories(){
    const sel=$("incomeCategory");if(!sel||sel.options.length)return;
    INCOME_CATEGORIES.forEach(c=>sel.add(new Option(`${c.icon} ${c.name}`,c.name)));
  }
  function renderIncomeChart(){
    const box=$("incomeChartMonth");if(!box)return;
    if(!box.value)box.value=currentMonth();
    const month=box.value,rows=income.filter(r=>r.date.startsWith(month)),total=incomeSum(r=>r.date.startsWith(month));
    renderPie("incomeCatChart","incomeCatLegend",INCOME_CATEGORIES.map(c=>({name:c.name,icon:c.icon,color:c.color,value:Math.round(rows.filter(r=>incomeCat(r.category).name===c.name).reduce((n,r)=>n+Math.round(r.amount*100),0))/100})),total,"RECEIVED");
    if(total<=0)$("incomeCatChart").innerHTML='<div class="no-chart">No income recorded for this month yet.</div>';
    $("incomeChartTotal").textContent=`${money(total)} received`;
  }
  function renderIncomeList(){
    const list=$("incomeList"),month=currentMonth();list.innerHTML="";
    const total=Math.round(income.filter(r=>r.date.startsWith(month)).reduce((n,r)=>n+Math.round(r.amount*100),0))/100;
    $("incomeMonthTotal").textContent=`${money(total)} this month`;
    renderIncomeChart();
    [...income].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,60).forEach(r=>{
      const row=document.createElement("div");row.className="recent-transaction due-row";
      const cat=incomeCat(r.category);
      row.innerHTML=`<span class="recent-category-icon" aria-hidden="true" style="background:${cat.color}26">${cat.icon}</span><span class="recent-main"><strong>${escapeHTML(r.source)}</strong><small>${escapeHTML(longDate(r.date))}${r.source!==cat.name?` · ${escapeHTML(cat.name)}`:""}</small></span><strong class="recent-amount">${money(r.amount)}</strong><span class="due-actions"><button class="icon-button" type="button" aria-label="Remove the income ${escapeHTML(r.source)}">×</button></span>`;
      row.querySelector("button").addEventListener("click",()=>{
        if(!confirm(`Remove “${r.source}”, ${money(r.amount)}?`))return;
        income=income.filter(x=>x.id!==r.id);lsSet(KEYS.income,JSON.stringify(income));renderIncomeList();renderBudgetHome();
      });
      list.appendChild(row);
    });
  }

  /* ----- Backup reminder on Home: after 30 days without an export, with a week's snooze ----- */
  function renderHomeNotices(){
    const host=$("homeNotices");host.innerHTML="";
    if(loadWarning){const warn=document.createElement("div");warn.className="notice load-warning";warn.setAttribute("role","alert");warn.innerHTML=`<span class="notice-text"><strong>Please check your records.</strong> ${escapeHTML(loadWarning)}</span>`;host.appendChild(warn);}
    if(expenses.length<10)return;
    const day=86400000,last=Date.parse(isoStamp(lsGet(KEYS.lastBackup)||"")),snooze=Date.parse(isoStamp(lsGet(KEYS.backupSnooze)||""));
    const age=Number.isNaN(last)?null:Math.floor((Date.now()-last)/day);
    if(age!==null&&age<30)return;
    if(!Number.isNaN(snooze)&&Date.now()-snooze<7*day)return;
    const box=document.createElement("div");box.className="notice";box.setAttribute("role","status");
    box.innerHTML=`<span class="notice-text"><strong>Time for a backup.</strong> ${age===null?`You have ${expenses.length} expenses and no backup from this device yet.`:`Your last backup was ${age} days ago.`}</span><span class="notice-actions"><button class="button button-primary" type="button" data-notice-export>Export backup</button><button class="button button-quiet" type="button" data-notice-later>Later</button></span>`;
    box.querySelector("[data-notice-export]").addEventListener("click",()=>{exportJSON();renderHomeNotices();});
    box.querySelector("[data-notice-later]").addEventListener("click",()=>{lsSet(KEYS.backupSnooze,new Date().toISOString());renderHomeNotices();});
    host.appendChild(box);
  }

  /* =====================================================================================
     Version 2.4: the + button and tucked-away form on phones, repeat an expense, her own
     payment methods, and trips with prices typed in a foreign currency.
     ===================================================================================== */
  const isPhone = () => window.matchMedia("(max-width: 700px)").matches;
  function setEntryOpen(open){document.body.classList.toggle("entry-open",!!open);$("fabAdd").setAttribute("aria-expanded",open?"true":"false");}
  function repeatExpense(id){
    const e=expenses.find(x=>x.id===id);if(!e)return;
    const today=localDate(),t=tripById(e.trip),onTrip=!!t&&today>=t.start&&today<=t.end;
    let entry;try{entry=normalizeExpense({date:today,item:e.item,price:e.price,category:e.category,method:e.method,...(onTrip?{trip:e.trip,fxAmount:e.fxAmount,fxCurrency:e.fxCurrency}:{})});}catch(err){return;}
    const previous=expenses;expenses=[...expenses,entry];
    if(!saveExpenses()){expenses=previous;return;}
    renderAll();undoEntry={addedId:entry.id};showUndoToast(`Added “${entry.item}” again for today, ${money(entry.price)}.`);
  }

  /* ----- Payment methods ----- */
  const rememberedMethod = () => { const v=cleanMethod(lsGet(KEYS.lastMethod)); return METHODS.includes(v)?v:""; };
  function setMethodValue(select,value){
    const v=cleanMethod(value);
    if(v&&![...select.options].some(o=>o.value===v))select.add(new Option(v,v));   // a method since taken off the list, still on an older expense
    select.value=v;
  }
  function fillMethodSelects(){
    ["expenseMethod","recurringMethod","subMethod"].forEach(id=>{
      const select=$(id),keep=select.value;
      if(select.options.length&&[...select.options].map(o=>o.value).join("\u0001")===["",...METHODS].join("\u0001"))return;
      select.innerHTML="";select.add(new Option(NO_METHOD,""));METHODS.forEach(m=>select.add(new Option(m,m)));
      if(id==="expenseMethod"&&$("expenseId").value)setMethodValue(select,keep);else select.value=METHODS.includes(keep)?keep:"";
    });
  }
  function renderMethodList(){
    const host=$("methodList");host.innerHTML="";
    METHODS.forEach(m=>{
      const chip=document.createElement("span");chip.className="method-chip";
      chip.innerHTML=`<i style="background:${methodColor(m)}"></i><span>${escapeHTML(m)}</span><button class="icon-button" type="button" data-method-act="rename" aria-label="Rename the payment method ${escapeHTML(m)}">✎</button><button class="icon-button" type="button" data-method-act="remove" aria-label="Remove the payment method ${escapeHTML(m)}">×</button>`;
      chip.querySelector('[data-method-act="rename"]').addEventListener("click",()=>startRenameMethod(m));
      chip.querySelector('[data-method-act="remove"]').addEventListener("click",()=>{
        if($("methodRenaming").value===m)stopRenameMethod();
        METHODS=METHODS.filter(x=>x!==m);lsSet(KEYS.methods,JSON.stringify(METHODS));
        fillMethodSelects();renderMethodList();renderReports();
        $("methodMessage").textContent=`“${m}” was taken off the list. Expenses already saved with it keep it.`;
      });
      host.appendChild(chip);
    });
    if(!METHODS.length)host.innerHTML='<p class="chart-subtitle">The list is empty. Add a payment method below.</p>';
  }
  // Rename (2.6.2): the list, and every saved expense, recurring item and subscription paid with it.
  function startRenameMethod(m){
    $("methodRenaming").value=m;$("methodNameLabel").textContent=`Rename “${m}” to`;$("methodName").value=m;
    $("methodSubmit").textContent="Rename";$("methodCancel").classList.remove("hidden");$("methodMessage").textContent="";
    $("methodName").focus();
  }
  function stopRenameMethod(){
    $("methodRenaming").value="";$("methodNameLabel").textContent="New payment method";$("methodName").value="";
    $("methodSubmit").textContent="Add payment method";$("methodCancel").classList.add("hidden");
  }
  function renameMethod(from,name,msg){
    if(!name||name.toLowerCase()===NO_METHOD.toLowerCase()){msg.textContent="Type the new name first.";return;}
    if(name===from){stopRenameMethod();return;}
    if(METHODS.some(m=>m!==from&&m.toLowerCase()===name.toLowerCase())){msg.textContent=`“${name}” is already on the list. Remove one of them instead.`;return;}
    const used=expenses.filter(e=>e.method===from).length;
    if(used&&!confirm(`Rename “${from}” to “${name}”? ${used} saved ${used===1?"expense":"expenses"} paid with “${from}” will change too.`))return;
    const prev={methods:METHODS,expenses,recurring,subs};
    METHODS=METHODS.map(m=>m===from?name:m);
    expenses=expenses.map(e=>e.method===from?{...e,method:name}:e);
    recurring=recurring.map(r=>r.method===from?{...r,method:name}:r);
    subs=subs.map(s=>s.method===from?{...s,method:name}:s);
    if(!lsSet(KEYS.methods,JSON.stringify(METHODS))||!saveExpenses()||!saveRecurring()||!saveSubs()){
      METHODS=prev.methods;expenses=prev.expenses;recurring=prev.recurring;subs=prev.subs;
      lsSet(KEYS.methods,JSON.stringify(METHODS));saveExpenses();saveRecurring();saveSubs();
      msg.textContent="Could not save in browser storage.";return;
    }
    if(lsGet(KEYS.lastMethod)===from)lsSet(KEYS.lastMethod,name);
    if(journalMethod===from)journalMethod=name;
    stopRenameMethod();renderAll();
    msg.textContent=`“${from}” is now “${name}”${used?`, on ${used} saved ${used===1?"expense":"expenses"} too`:""}.`;
  }
  function addMethod(event){
    event.preventDefault();
    const name=tidyName($("methodName").value,30),msg=$("methodMessage");
    if($("methodRenaming").value){renameMethod($("methodRenaming").value,name,msg);return;}
    if(!name||name.toLowerCase()===NO_METHOD.toLowerCase()){msg.textContent="Type a name first, for example BPI credit card.";return;}
    if(METHODS.some(m=>m.toLowerCase()===name.toLowerCase())){msg.textContent=`“${name}” is already on the list.`;return;}
    if(METHODS.length>=20){msg.textContent="The list holds up to 20 payment methods. Remove one first.";return;}
    const previous=METHODS;METHODS=[...METHODS,name];
    if(!lsSet(KEYS.methods,JSON.stringify(METHODS))){METHODS=previous;msg.textContent="Could not save in browser storage.";return;}
    $("methodName").value="";fillMethodSelects();renderMethodList();renderReports();msg.textContent=`“${name}” added. It is now a choice in “Paid with”.`;
  }

  /* ----- Trips: {id,name,start,end,currency,rate}. rate = pesos for 1 unit of the trip's currency. ----- */
  const CURRENCIES = [["JPY","Japanese yen"],["USD","US dollar"],["KRW","South Korean won"],["SGD","Singapore dollar"],["HKD","Hong Kong dollar"],["TWD","Taiwan dollar"],["THB","Thai baht"],["VND","Vietnamese dong"],["MYR","Malaysian ringgit"],["IDR","Indonesian rupiah"],["CNY","Chinese yuan"],["AUD","Australian dollar"],["EUR","Euro"],["GBP","British pound"],["PHP","Philippine peso (no conversion)"]];
  function cleanTrips(v){
    if(!Array.isArray(v))return [];
    const seen=new Set();
    return v.map(t=>{
      if(!t||typeof t!=="object")return null;
      const name=String(t.name||"").trim().slice(0,60),currency=String(t.currency||"PHP").trim().toUpperCase(),rate=Number(t.rate);
      if(!name||!validDate(t.start)||!validDate(t.end)||t.start>t.end||!/^[A-Z]{3}$/.test(currency))return null;
      if(currency!=="PHP"&&!(Number.isFinite(rate)&&rate>0&&rate<=1000000))return null;
      let id=String(t.id||makeId()).slice(0,80);if(seen.has(id))id=makeId();seen.add(id);
      return {id,name,start:t.start,end:t.end,currency,rate:currency==="PHP"?1:rate};
    }).filter(Boolean).slice(0,200);
  }
  const tripById = id => id ? trips.find(t=>t.id===id) : undefined;
  const tripForDate = date => trips.filter(t=>date>=t.start&&date<=t.end).sort((a,b)=>b.start.localeCompare(a.start))[0];
  function fxMoney(amount,currency){ try { return new Intl.NumberFormat("en-PH",{style:"currency",currency,currencyDisplay:"narrowSymbol"}).format(amount); } catch(e) { return `${currency} ${amount}`; } }
  const fxSymbol = currency => fxMoney(0,currency).replace(/[\d.,\s]/g,"") || currency;
  const rateText = t => `₱${Number(t.rate).toLocaleString("en-PH",{maximumFractionDigits:4})} for ${fxSymbol(t.currency)}1`;
  function saveTrips(){return lsSet(KEYS.trips,JSON.stringify(trips));}
  function tripStats(t){
    const rows=expenses.filter(e=>e.trip===t.id);
    return {rows,total:sum(rows),typed:Math.round(rows.filter(e=>e.fxCurrency===t.currency).reduce((n,e)=>n+e.fxAmount*100,0))/100,days:Math.round((new Date(t.end+"T00:00:00")-new Date(t.start+"T00:00:00"))/86400000)+1};
  }
  /* The entry form: a Trip box appears once a trip exists; on a trip abroad the price can be typed in that currency. */
  function setCurrencyChoice(foreign){document.querySelectorAll('input[name="expenseCurrency"]').forEach(r=>{r.checked=(r.value==="FX")===!!foreign;});}
  function fxMode(){const t=tripById($("expenseTrip").value);return t&&t.currency!=="PHP"&&document.querySelector('input[name="expenseCurrency"][value="FX"]').checked?t:null;}
  function fillTripSelect(){
    const select=$("expenseTrip"),keep=select.value;select.innerHTML="";select.add(new Option("No trip",""));
    [...trips].sort((a,b)=>b.start.localeCompare(a.start)).forEach(t=>select.add(new Option(t.name,t.id)));
    select.value=trips.some(t=>t.id===keep)?keep:"";
    $("tripFields").classList.toggle("hidden",!trips.length);
  }
  function syncTripFields(){
    const t=tripById($("expenseTrip").value),foreign=!!t&&t.currency!=="PHP";
    $("currencyToggle").classList.toggle("hidden",!foreign);
    if(foreign)$("fxLabel").textContent=`${fxSymbol(t.currency)} ${t.currency}`;
    const fx=fxMode(),typed=Number($("expensePrice").value);
    $("priceLabel").textContent=fx?`Price (${fx.currency})`:"Price (PHP)";
    $("priceSymbol").textContent=fx?fxSymbol(fx.currency):"₱";
    $("fxHint").textContent=fx?(typed>0?`≈ ${money(typed*fx.rate)} at ${rateText(fx)}`:`Type the price in ${fx.currency}. It is saved in pesos at ${rateText(fx)}.`):"";
  }
  // A new expense joins the trip its date falls in, unless she has chosen a trip herself.
  function autoTrip(){
    if(!tripTouched&&!$("expenseId").value){const t=tripForDate($("expenseDate").value);$("expenseTrip").value=t?t.id:"";setCurrencyChoice(true);}
    syncTripFields();
  }
  function syncTripRateField(){
    const c=$("tripCurrency").value;
    $("tripRateField").classList.toggle("hidden",c==="PHP");
    $("tripRateLabel").textContent=`Pesos for 1 ${c}`;
  }
  function resetTripForm(){
    $("tripForm").reset();$("tripId").value="";$("tripStart").value=localDate();$("tripEnd").value=localDate();$("tripCurrency").value="JPY";
    $("tripSaveBtn").textContent="Add trip";$("tripCancelBtn").classList.add("hidden");syncTripRateField();
  }
  function saveTrip(event){
    event.preventDefault();
    const id=$("tripId").value,msg=$("tripMessage");
    if($("tripStart").value>$("tripEnd").value){msg.textContent="The trip ends before it starts. Check the two dates.";return;}
    const list=cleanTrips([{id:id||makeId(),name:$("tripName").value,start:$("tripStart").value,end:$("tripEnd").value,currency:$("tripCurrency").value,rate:$("tripRate").value}]);
    if(!list.length){msg.textContent=$("tripCurrency").value==="PHP"?"Check the name and the two dates.":"Check the name, the two dates and the exchange rate.";return;}
    const previous=trips;
    trips=id&&trips.some(t=>t.id===id)?trips.map(t=>t.id===id?list[0]:t):[...trips,list[0]].slice(-200);
    if(!saveTrips()){trips=previous;msg.textContent="Could not save in browser storage.";return;}
    resetTripForm();renderAll();autoTrip();
    msg.textContent=id?`“${list[0].name}” updated.`:`“${list[0].name}” added. Expenses dated within the trip join it automatically.`;
  }
  function onTripListClick(event){
    const button=event.target.closest("button[data-trip-act]");if(!button)return;
    const t=tripById(button.closest("[data-trip]").dataset.trip);if(!t)return;
    if(button.dataset.tripAct==="view"){setJournalFilters({trip:t.id,sort:"date-desc"});go("transactions");}
    else if(button.dataset.tripAct==="edit"){
      $("tripId").value=t.id;$("tripName").value=t.name;$("tripStart").value=t.start;$("tripEnd").value=t.end;$("tripCurrency").value=t.currency;if($("tripCurrency").value!==t.currency){$("tripCurrency").add(new Option(t.currency,t.currency));$("tripCurrency").value=t.currency;}
      $("tripRate").value=t.currency==="PHP"?"":t.rate;syncTripRateField();
      $("tripSaveBtn").textContent="Save changes";$("tripCancelBtn").classList.remove("hidden");$("tripMessage").textContent="";
      $("tripForm").scrollIntoView({block:"start"});$("tripName").focus({preventScroll:true});
    }
    else if(button.dataset.tripAct==="remove"){
      const n=expenses.filter(e=>e.trip===t.id).length;
      if(!confirm(`Remove the trip “${t.name}”? ${n?`Its ${n} ${n===1?"expense stays":"expenses stay"} in your records, without the trip label.`:"No expenses are affected."}`))return;
      const previous=expenses;
      expenses=expenses.map(e=>{if(e.trip!==t.id)return e;const copy={...e};delete copy.trip;return copy;});
      if(n&&!saveExpenses()){expenses=previous;return;}
      trips=trips.filter(x=>x.id!==t.id);saveTrips();if(journalTrip===t.id)journalTrip="";
      if($("tripId").value===t.id)resetTripForm();
      renderAll();autoTrip();$("tripMessage").textContent=`“${t.name}” removed.`;
    }
  }
  function renderTrips(){
    const host=$("tripList");if(!host)return;host.innerHTML="";
    const today=localDate(),range=t=>`${shortDate(t.start)} to ${new Date(t.end+"T00:00:00").toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"})}`;
    if(!trips.length){host.innerHTML='<div class="empty-state"><span aria-hidden="true">🧳</span><h3>No trips yet</h3><p>Add one above. While you are away, new expenses join it on their own.</p></div>';return;}
    [...trips].sort((a,b)=>b.start.localeCompare(a.start)).forEach(t=>{
      const st=tripStats(t),state=today<t.start?"Upcoming":today>t.end?"Finished":"Happening now";
      const cats=categories.map(c=>({c,v:sum(st.rows.filter(e=>e.category===c.name))})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).slice(0,5);
      const card=document.createElement("article");card.className="trip-card";card.dataset.trip=t.id;
      card.innerHTML=`<header class="trip-card__head"><div><h3>${escapeHTML(t.name)}</h3><p>${escapeHTML(range(t))} · ${st.days} ${st.days===1?"day":"days"} · <span class="trip-state${state==="Happening now"?" is-now":""}">${state}</span></p></div><strong class="trip-card__total">${money(st.total)}</strong></header>
        <p class="trip-card__meta">${st.rows.length} ${st.rows.length===1?"entry":"entries"} · ${money(st.total/st.days)} a day${t.currency!=="PHP"?` · ${escapeHTML(fxMoney(st.typed,t.currency))} typed in ${escapeHTML(t.currency)} · ${escapeHTML(rateText(t))}`:""}</p>
        ${cats.length?`<ul class="trip-cats">${cats.map(x=>`<li><span>${x.c.icon} ${escapeHTML(x.c.name)}</span><strong>${money(x.v)}</strong></li>`).join("")}</ul>`:'<p class="chart-subtitle">No expenses on this trip yet.</p>'}
        <div class="trip-actions"><button class="button button-outline" type="button" data-trip-act="view">View expenses</button><button class="button button-outline" type="button" data-trip-act="edit">Edit</button><button class="button button-quiet" type="button" data-trip-act="remove">Remove</button></div>`;
      host.appendChild(card);
    });
  }
  // Home: a small card while a trip is under way
  function renderTripHome(){
    const box=$("homeTrip");if(!box)return;
    const today=localDate(),t=tripForDate(today);
    if(!t){box.innerHTML="";box.className="";return;}
    const st=tripStats(t),dayNo=Math.round((new Date(today+"T00:00:00")-new Date(t.start+"T00:00:00"))/86400000)+1;
    box.className="panel trip-home";
    box.innerHTML=`<div><p class="eyebrow">ON A TRIP · DAY ${dayNo} OF ${st.days}</p><h2 class="trip-home__title">${escapeHTML(t.name)}</h2><p class="chart-subtitle">${money(st.total)} so far${t.currency!=="PHP"&&st.typed?` · ${escapeHTML(fxMoney(st.typed,t.currency))}`:""} · ${money(st.total/dayNo)} a day</p></div><a class="button button-outline" href="#/trips">Trip details</a>`;
  }

  /* =====================================================================================
     Version 2.6: Subscriptions (KEYS.subs). Each has the date it next renews or expires (`next`),
     a cycle (monthly | yearly) and `auto` (auto-debit). Auto-debit ones are recorded by themselves
     on the day (processAutoDebits, on start and whenever the app comes back into view) and move
     forward a cycle. The others wait on Home for Renewed or Let it end. `day` keeps the original
     day of the month, so a plan on the 31st stays at month end instead of drifting to the 28th.
     Payments are ordinary expenses in the Subscriptions category; nothing links them back.
     2.6.1: an expense typed in that category that matches no subscription by name is offered on
     the Subscriptions screen (and in the toast after saving) so she can track it in one tap.
     ===================================================================================== */
  function cleanSubs(v){   // runs on the first lines of the app: no consts from further down
    if(!Array.isArray(v))return [];
    const seen=new Set();
    return v.map(r=>{
      if(!r||typeof r!=="object")return null;
      const name=String(r.name||"").trim().slice(0,60),price=cleanAmount(r.price);
      if(!name||!price||!validDate(r.next))return null;
      let day=Math.round(Number(r.day));if(!(day>=1&&day<=31))day=Number(r.next.slice(8,10));
      const remind=[-1,0,1,3,7].includes(Number(r.remind))?Number(r.remind):3;
      let id=String(r.id||makeId()).slice(0,80);if(seen.has(id))id=makeId();seen.add(id);
      const out={id,name,price,cycle:r.cycle==="yearly"?"yearly":"monthly",next:r.next,day,auto:r.auto!==false,remind,method:cleanMethod(r.method),notes:String(r.notes||"").trim().slice(0,200),status:r.status==="ended"?"ended":"active"};
      if(out.status==="ended"&&validDate(r.endedOn))out.endedOn=r.endedOn;
      return out;
    }).filter(Boolean).slice(0,200);
  }
  const SUB_CATEGORY = "Subscriptions";
  const saveSubs = () => lsSet(KEYS.subs,JSON.stringify(subs));
  const subById = id => subs.find(s=>s.id===id);
  const daysUntil = date => Math.round((new Date(date+"T00:00:00")-new Date(localDate()+"T00:00:00"))/86400000);
  const subDate = date => date.slice(0,4)===localDate().slice(0,4)?shortDate(date):new Date(date+"T00:00:00").toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"});
  function addCycle(date,cycle,day){
    const [y,m]=date.split("-").map(Number),t=new Date(y,m-1+(cycle==="yearly"?12:1),1),last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();
    return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(Math.min(day,last)).padStart(2,"0")}`;
  }
  // Active ones inside their reminder window, plus by-hand ones past their date that were neither renewed nor ended.
  function subsSoon(){
    return subs.filter(s=>{if(s.status!=="active")return false;const d=daysUntil(s.next);return (!s.auto&&d<0)||(s.remind>=0&&d>=0&&d<=s.remind);}).sort((a,b)=>a.next.localeCompare(b.next));
  }
  function subStatus(s){
    if(s.status==="ended")return s.endedOn?`Ended ${subDate(s.endedOn)}`:"Ended";
    const d=daysUntil(s.next),word=s.auto?"Renews":"Expires";
    if(d<0)return `Expired ${subDate(s.next)} · not renewed yet`;
    if(d===0)return `${word} today`;
    if(d===1)return `${word} tomorrow`;
    return `${word} ${subDate(s.next)}${d<=60?` (in ${d} days)`:""}`;
  }
  const remindText = s => s.remind<0?"No reminder":s.remind===0?"Reminder on the day":`Reminder ${s.remind} ${s.remind===1?"day":"days"} before`;
  function processAutoDebits(){
    const today=localDate(),added=[],before=subs.map(s=>({...s}));
    subs.forEach(s=>{
      for(let n=0;s.status==="active"&&s.auto&&s.next<=today&&n<36;n++){
        try{added.push(normalizeExpense({date:s.next,item:s.name,price:s.price,category:SUB_CATEGORY,method:s.method,notes:"Auto-debit"}));}catch(e){break;}
        s.next=addCycle(s.next,s.cycle,s.day);
      }
    });
    if(!added.length)return;
    const previous=expenses;expenses=[...expenses,...added];
    if(!saveExpenses()||!saveSubs()){expenses=previous;subs=before;saveExpenses();saveSubs();return;}
    renderAll();
    undoEntry={addedIds:added.map(e=>e.id)};   // Undo removes the payments; the dates stay moved on, so they are not added again
    const one=added[0];
    showUndoToast(added.length===1?`Auto-debit: added “${one.item}”, ${money(one.price)}, for ${shortDate(one.date)}.`:`Auto-debit: added ${added.length} subscription payments (${money(sum(added))}).`);
  }
  function renewSub(id){
    const s=subById(id);if(!s||s.status!=="active")return;
    const today=localDate();
    let entry;try{entry=normalizeExpense({date:today,item:s.name,price:s.price,category:SUB_CATEGORY,method:s.method,notes:"Renewed"});}catch(e){return;}
    const previous=expenses;expenses=[...expenses,entry];
    if(!saveExpenses()){expenses=previous;return;}
    const restore={id:s.id,next:s.next,day:s.day};
    if(s.next<today)s.day=Number(today.slice(8,10));   // renewed after it lapsed: the new period starts today
    s.next=addCycle(s.next<today?today:s.next,s.cycle,s.day);saveSubs();renderAll();
    undoEntry={addedId:entry.id,subRestore:restore};
    showUndoToast(`Renewed “${s.name}”: ${money(s.price)} added. Next ${s.auto?"renewal":"expiry"} ${subDate(s.next)}.`);
  }
  function endSub(id){
    const s=subById(id);if(!s)return;
    if(!confirm(`Mark “${s.name}” as ended? Little Garden stops reminding you${s.auto?" and stops adding its payments":""}. Payments already recorded stay.`))return;
    s.status="ended";s.endedOn=localDate();saveSubs();renderAll();
    showUndoToast(`“${s.name}” ended. You can restart it from Subscriptions.`,false);
  }
  function removeSub(id){
    const s=subById(id);if(!s)return;
    if(!confirm(`Remove “${s.name}” from Subscriptions? Payments already recorded stay in your expenses.`))return;
    subs=subs.filter(x=>x.id!==id);saveSubs();if($("subId").value===id)resetSubForm();renderAll();
  }
  function syncSubFields(){
    const auto=$("subAuto").checked;
    $("subNextLabel").textContent=auto?"Next renewal date":"Expiry date";
    $("subAutoHint").textContent=auto?"On the renewal date the payment is added to your expenses by itself, and the date moves on a month or a year. You can undo it.":"Not paid automatically. Little Garden reminds you before it expires; tap Renewed when you pay, or Let it end.";
  }
  function resetSubForm(){
    $("subForm").reset();$("subId").value="";$("subNext").min=localDate();$("subRemind").value="3";$("subAuto").checked=true;
    $("subSaveBtn").textContent="Add subscription";$("subCancelBtn").classList.add("hidden");syncSubFields();
  }
  function saveSub(event){
    event.preventDefault();
    const id=$("subId").value,msg=$("subMessage"),next=$("subNext").value,old=id?subById(id):null;
    if(!validDate(next)){msg.textContent="Pick the date it next renews or expires.";return;}
    if(next<localDate()&&!(old&&old.next===next)){msg.textContent="Pick today or a later date: the next time it renews or expires.";return;}
    const list=cleanSubs([{id:id||makeId(),name:$("subName").value,price:$("subPrice").value,cycle:$("subCycle").value,next,day:old&&old.next===next?old.day:Number(next.slice(8,10)),auto:$("subAuto").checked,remind:$("subRemind").value,method:$("subMethod").value,notes:$("subNotes").value,status:"active"}]);
    if(!list.length){msg.textContent="Check the name and the price.";return;}
    const previous=subs;
    subs=old?subs.map(s=>s.id===id?list[0]:s):[...subs,list[0]].slice(-200);
    if(!saveSubs()){subs=previous;msg.textContent="Could not save in browser storage.";return;}
    resetSubForm();renderAll();
    const s=list[0];
    msg.textContent=`“${s.name}” ${old?(old.status==="ended"?"restarted":"updated"):"added"}. ${s.auto?`It will be recorded by itself on ${subDate(s.next)}.`:`Expires ${subDate(s.next)}.`}`;
    processAutoDebits();   // a plan that renews today is recorded straight away
  }
  function editSub(s){
    $("subId").value=s.id;$("subName").value=s.name;$("subPrice").value=s.price;$("subCycle").value=s.cycle;
    $("subNext").min=s.next<localDate()?s.next:localDate();$("subNext").value=s.status==="ended"?"":s.next;
    if(s.status==="ended")$("subNext").min=localDate();
    $("subRemind").value=String(s.remind);$("subAuto").checked=s.auto;$("subNotes").value=s.notes;
    $("subMethod").value=s.method;if(s.method&&$("subMethod").value!==s.method){$("subMethod").add(new Option(s.method,s.method));$("subMethod").value=s.method;}
    $("subSaveBtn").textContent=s.status==="ended"?"Restart subscription":"Save changes";$("subCancelBtn").classList.remove("hidden");
    $("subMessage").textContent=s.status==="ended"?"Pick the date it next renews or expires, then tap Restart.":"";syncSubFields();
    $("subForm").scrollIntoView({block:"start"});$("subName").focus({preventScroll:true});
  }
  // A calendar file for the phone's own Calendar app, which can notify her even while Little Garden is closed.
  function subCalendarFile(id){
    const s=subById(id);if(!s)return;
    const esc=t=>String(t).replace(/\\/g,"\\\\").replace(/;/g,"\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");
    const stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
    let rule="";
    if(s.auto)rule=s.cycle==="yearly"?"RRULE:FREQ=YEARLY":s.day<=28?`RRULE:FREQ=MONTHLY;BYMONTHDAY=${s.day}`:`RRULE:FREQ=MONTHLY;BYMONTHDAY=${[28,29,30,31].filter(x=>x<=s.day).join(",")};BYSETPOS=-1`;
    const before=Math.max(0,s.remind),alarm=(trigger,text)=>["BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${esc(text)}`,`TRIGGER:${trigger}`,"END:VALARM"];
    const title=s.auto?`${s.name} renews (${money(s.price)})`:`${s.name} expires`;
    const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//isaymotion//Little Garden//EN","CALSCALE:GREGORIAN","BEGIN:VEVENT",
      `UID:${s.id}-${s.next}@little-garden`,`DTSTAMP:${stamp}`,`DTSTART:${s.next.replace(/-/g,"")}T090000`,"DURATION:PT30M",...(rule?[rule]:[]),
      `SUMMARY:${esc(title)}`,`DESCRIPTION:${esc(`${s.auto?"Auto-debit":"Renew it to keep it"}: ${money(s.price)} a ${s.cycle==="yearly"?"year":"month"}${s.method?`, paid with ${s.method}`:""}. From Little Garden.`)}`,
      ...(before>0?alarm(`-P${before}D`,`${s.name} ${s.auto?"renews":"expires"} in ${before} ${before===1?"day":"days"}`):[]),...alarm("PT0S",title),"END:VEVENT","END:VCALENDAR"];
    downloadFile(`${s.name.replace(/[^\w-]+/g,"-").replace(/^-+|-+$/g,"").toLowerCase()||"subscription"}-reminder.ics`,lines.join("\r\n")+"\r\n","text/calendar;charset=utf-8");
  }
  function subCard(s){
    const soon=s.status==="active"&&subsSoon().includes(s),card=document.createElement("article");card.className="trip-card sub-card";card.dataset.sub=s.id;
    const acts=s.status==="ended"?'<button class="button button-outline" type="button" data-sub-act="edit">Restart</button><button class="button button-quiet" type="button" data-sub-act="remove">Remove</button>'
      :`${s.auto?"":'<button class="button button-primary" type="button" data-sub-act="renew">Renewed</button>'}<button class="button button-outline" type="button" data-sub-act="calendar">Add to Calendar</button><button class="button button-outline" type="button" data-sub-act="edit">Edit</button><button class="button button-quiet" type="button" data-sub-act="end">Let it end</button><button class="button button-quiet" type="button" data-sub-act="remove">Remove</button>`;
    card.innerHTML=`<header class="trip-card__head"><div><h3>${escapeHTML(s.name)}</h3><p><span class="trip-state${soon?" is-now":""}">${escapeHTML(subStatus(s))}</span></p></div><strong class="trip-card__total">${money(s.price)}<small> / ${s.cycle==="yearly"?"year":"month"}</small></strong></header>
      <p class="trip-card__meta">${s.auto?"Auto-debit":"Paid by hand"} · ${escapeHTML(s.method||"No payment method")}${s.status==="active"?` · ${escapeHTML(remindText(s))}`:""}</p>${s.notes?`<p class="trip-card__meta">${escapeHTML(s.notes)}</p>`:""}
      <div class="trip-actions">${acts}</div>`;
    return card;
  }
  // 2.6.1: expenses in the Subscriptions category that no subscription covers, offered for tracking.
  const subNorm = t => String(t||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const SUB_MONTHS = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
  const SUB_DATE_RE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b|\b(\d{4})-(\d{2})-(\d{2})\b/i;
  function subSkipped(){try{const v=JSON.parse(lsGet(KEYS.subsSkipped)||"[]");return Array.isArray(v)?v:[];}catch(e){return [];}}
  function subGuessName(e){
    let t=String(e.item||"").replace(SUB_DATE_RE," ").replace(/\s+/g," ").trim();
    t=t.replace(/[\s,(-]*\b(till|until|thru|through|to|expires?|exp|valid|due|renews?|from)\b\.?[\s,)]*$/i,"");
    t=t.replace(/\b(annual|annually|yearly|monthly|per (month|year)|1 ?(yr|year)|12 ?(mos?|months))\b/ig," ").replace(/[\s,(-]+$/,"").replace(/\s+/g," ").trim();
    return (t||String(e.item||"").trim()).slice(0,60);
  }
  function untrackedSub(e){
    if(!e||e.category!==SUB_CATEGORY)return false;
    const item=subNorm(e.item),name=subNorm(subGuessName(e));
    if(!item)return false;
    return !subs.some(s=>{const n=subNorm(s.name);return n&&(item.includes(n)||n.includes(name));});
  }
  function subsFound(){
    const skipped=new Set(subSkipped()),cut=new Date();cut.setDate(cut.getDate()-400);
    const since=`${cut.getFullYear()}-${String(cut.getMonth()+1).padStart(2,"0")}-${String(cut.getDate()).padStart(2,"0")}`,byName=new Map();
    expenses.filter(e=>e.date>=since&&!skipped.has(subNorm(subGuessName(e)))&&untrackedSub(e)).sort((a,b)=>b.date.localeCompare(a.date)).forEach(e=>{const k=subNorm(subGuessName(e));if(!byName.has(k))byName.set(k,e);});
    return [...byName.values()].slice(0,12);
  }
  function guessSub(e){
    const text=`${e.item} ${e.notes||""}`,today=localDate(),m=text.match(SUB_DATE_RE);
    let next="";
    if(m){const d=m[1]?`${m[3]}-${String(SUB_MONTHS.indexOf(m[1].slice(0,3).toLowerCase())+1).padStart(2,"0")}-${String(m[2]).padStart(2,"0")}`:`${m[4]}-${m[5]}-${m[6]}`;if(validDate(d)&&d>=today)next=d;}
    const yearly=/\b(annual|annually|yearly|1 ?(yr|year)|12 ?(mos?|months))\b/i.test(text)||(next&&daysUntil(next)>200);
    const cycle=yearly?"yearly":"monthly";
    if(!next){const day=Number(e.date.slice(8,10));next=addCycle(e.date,cycle,day);for(let n=0;next<today&&n<60;n++)next=addCycle(next,cycle,day);}
    return {name:subGuessName(e),price:e.price,cycle,next,method:e.method||""};
  }
  function trackFromExpense(id){
    const e=expenses.find(x=>x.id===id);if(!e)return;
    resetSubForm();const g=guessSub(e);
    $("subName").value=g.name;$("subPrice").value=g.price;$("subCycle").value=g.cycle;$("subNext").value=g.next;
    $("subMethod").value=g.method;if(g.method&&$("subMethod").value!==g.method){$("subMethod").add(new Option(g.method,g.method));$("subMethod").value=g.method;}
    $("subCancelBtn").classList.remove("hidden");
    $("subMessage").textContent=`Filled in from “${e.item}”. Check the date and auto-debit, then tap Add subscription.`;
    $("subForm").scrollIntoView({block:"start"});
  }
  function skipFound(id){   // remembered by name, so older and later payments of it stay hidden too
    const e=expenses.find(x=>x.id===id);if(!e)return;const key=subNorm(subGuessName(e));
    const list=[...subSkipped().filter(x=>x!==key),key].slice(-200);lsSet(KEYS.subsSkipped,JSON.stringify(list));renderSubs();
  }
  function renderSubsFound(){
    const wrap=$("subFound");if(!wrap)return;
    const found=subsFound(),list=$("subFoundList");wrap.classList.toggle("hidden",!found.length);list.innerHTML="";
    found.forEach(e=>{
      const row=document.createElement("div");row.className="recent-transaction due-row";row.dataset.found=e.id;
      row.innerHTML=`<span class="recent-category-icon" aria-hidden="true">📺</span><span class="recent-main"><strong>${escapeHTML(e.item)}</strong><small>Paid ${escapeHTML(subDate(e.date))}${e.method?` · ${escapeHTML(e.method)}`:""}</small></span><strong class="recent-amount">${money(e.price)}</strong><span class="due-actions"><button class="button button-primary" type="button" data-found-act="track" aria-label="Track ${escapeHTML(e.item)}">Track</button><button class="button button-quiet" type="button" data-found-act="skip" aria-label="Not a subscription: ${escapeHTML(e.item)}">Not a subscription</button></span>`;
      list.appendChild(row);
    });
  }
  function renderSubs(){
    renderSubsFound();
    const host=$("subList");if(!host)return;
    const active=subs.filter(s=>s.status==="active").sort((a,b)=>a.next.localeCompare(b.next)),ended=subs.filter(s=>s.status==="ended").sort((a,b)=>(b.endedOn||"").localeCompare(a.endedOn||""));
    const monthly=Math.round(active.reduce((n,s)=>n+(s.cycle==="yearly"?s.price/12:s.price)*100,0))/100;
    $("subsTotal").textContent=active.length?`About ${money(monthly)} a month, ${money(monthly*12)} a year, for ${active.length} active ${active.length===1?"subscription":"subscriptions"}.`:"";
    host.innerHTML="";
    if(!active.length)host.innerHTML='<div class="empty-state"><span aria-hidden="true">📺</span><h3>No subscriptions yet</h3><p>Add one above, with the date it next renews or expires.</p></div>';
    active.forEach(s=>host.appendChild(subCard(s)));
    $("subEndedWrap").classList.toggle("hidden",!ended.length);$("subEndedList").innerHTML="";ended.forEach(s=>$("subEndedList").appendChild(subCard(s)));
  }
  function onSubListClick(event){
    const button=event.target.closest("button[data-sub-act]");if(!button)return;
    const id=button.closest("[data-sub]").dataset.sub,s=subById(id),act=button.dataset.subAct;if(!s)return;
    if(act==="renew")renewSub(id);else if(act==="end")endSub(id);else if(act==="remove")removeSub(id);
    else if(act==="calendar")subCalendarFile(id);else if(act==="edit")editSub(s);
  }
  function renderSubsHome(){
    const panel=$("subsHome");if(!panel)return;
    const soon=subsSoon(),list=$("subsHomeList");panel.classList.toggle("hidden",!soon.length);list.innerHTML="";
    soon.forEach(s=>{
      const row=document.createElement("div");row.className="recent-transaction due-row";row.dataset.sub=s.id;
      row.innerHTML=`<span class="recent-category-icon" aria-hidden="true">📺</span><span class="recent-main"><strong>${escapeHTML(s.name)}</strong><small>${escapeHTML(subStatus(s))}${s.auto?" · auto-debit, added on the day":""}</small></span><strong class="recent-amount">${money(s.price)}</strong><span class="due-actions">${s.auto?"":`<button class="button button-primary" type="button" data-sub-act="renew" aria-label="Renewed ${escapeHTML(s.name)}">Renewed</button>`}<button class="button button-quiet" type="button" data-sub-act="end" aria-label="Let ${escapeHTML(s.name)} end">Let it end</button></span>`;
      list.appendChild(row);
    });
    updateBadges();
  }
  // Once, when 2.6 first opens: monthly and yearly recurring expenses in the Subscriptions category move here.
  // They were added by tap, so they come over as paid by hand (not auto-debit); she can switch each one.
  function migrateRecurringSubs(){
    if(lsGet(KEYS.subsMigrated))return 0;
    const moving=recurring.filter(r=>r.category===SUB_CATEGORY&&(r.freq==="monthly"||r.freq==="yearly")),today=localDate();
    const made=moving.map(r=>{
      const p=duePeriod(r);let next;
      if(p&&r.done!==p.key)next=p.date;                       // this period's payment is still to record
      else{
        const now=new Date(),y=now.getFullYear(),m=r.freq==="yearly"?r.month:now.getMonth()+1,last=new Date(y,m,0).getDate();
        next=`${y}-${String(m).padStart(2,"0")}-${String(Math.min(r.day,last)).padStart(2,"0")}`;
        if(p||next<today)next=addCycle(next,r.freq,r.day);
      }
      return {id:makeId(),name:r.item,price:r.price,cycle:r.freq,next,day:r.day,auto:false,remind:3,method:r.method,status:"active"};
    });
    const nextSubs=[...subs,...cleanSubs(made)],ids=new Set(moving.map(r=>r.id)),nextRecurring=recurring.filter(r=>!ids.has(r.id));
    if(made.length){
      if(!lsSet(KEYS.subs,JSON.stringify(nextSubs)))return 0;
      subs=nextSubs;recurring=nextRecurring;saveRecurring();
    }
    lsSet(KEYS.subsMigrated,new Date().toISOString());
    return made.length;
  }
  function initSubs(){
    $("subForm").addEventListener("submit",saveSub);
    $("subCancelBtn").addEventListener("click",()=>{resetSubForm();$("subMessage").textContent="";});
    $("subAuto").addEventListener("change",syncSubFields);
    ["subList","subEndedList","subsHomeList"].forEach(id=>$(id).addEventListener("click",onSubListClick));
    $("subFoundList").addEventListener("click",event=>{const b=event.target.closest("button[data-found-act]");if(!b)return;const id=b.closest("[data-found]").dataset.found;if(b.dataset.foundAct==="track")trackFromExpense(id);else skipFound(id);});
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){processAutoDebits();renderSubsHome();}});
    resetSubForm();
  }

  /* =====================================================================================
     Version 2.3: Pay me. QR codes and account details to show or send when someone pays her back.
     Details live in localStorage (KEYS.payMe). The pictures live in IndexedDB, because every
     isaymotion app shares one origin and its small (~5 MB) localStorage. Both travel in the JSON backup.
     ===================================================================================== */
  const PAY_ACCOUNTS = [   // ids are storage keys: never rename one. Banks in alphabetical order.
    {id:"gcash",name:"GCash",short:"GC",kind:"E-wallet",color:"#1f63d6",numberLabel:"GCash number"},
    {id:"maya",name:"Maya (PayMaya)",short:"MY",kind:"E-wallet",color:"#0f9d6b",numberLabel:"Maya number"},
    {id:"bdo",name:"BDO",short:"BDO",kind:"Bank",color:"#1546a0"},
    {id:"bpi",name:"BPI",short:"BPI",kind:"Bank",color:"#b3242a"},
    {id:"gotyme",name:"GoTyme",short:"GT",kind:"Bank",color:"#0a9fb0"},
    {id:"maribank",name:"MariBank",short:"MR",kind:"Bank",color:"#e8662a"},
    {id:"mayabank",name:"Maya Bank",short:"MB",kind:"Bank",color:"#127a57"},
    {id:"metrobank",name:"Metrobank",short:"MT",kind:"Bank",color:"#24408e"},
    {id:"securitybank",name:"Security Bank",short:"SB",kind:"Bank",color:"#1787c6"},
    {id:"unionbank",name:"UnionBank",short:"UB",kind:"Bank",color:"#e07b00"}
  ];
  const PAY_DB = "little-garden-pay-me", PAY_STORE = "qr";
  let payMeta = {};            // {gcash:{name,number,note,updatedAt}, ...}
  const payQr = {};            // account id -> picture as a data URL (from IndexedDB)
  let payEditing = "";         // account whose editor is open
  let payDraftQr = null;       // picture picked in the open editor: null = unchanged, "" = remove, else data URL
  let payReady = false, payProblem = "";
  let payLoaded = Promise.resolve();
  const payAccount = id => PAY_ACCOUNTS.find(a=>a.id===id);
  const paySaved = id => !!(payQr[id] || (payMeta[id] && (payMeta[id].name || payMeta[id].number)));
  const payInitials = a => a.short || a.name.slice(0,2).toUpperCase();
  const payBadge = (a,extra="") => `<span class="pay-badge${extra}${payInitials(a).length>2?" pay-badge--3":""}" aria-hidden="true" style="--pay:${a.color}">${payInitials(a)}</span>`;
  const isQrDataUrl = v => typeof v==="string" && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length<8e6;
  const canShareFiles = (() => { try { return !!(navigator.canShare && navigator.share && navigator.canShare({files:[new File(["x"],"qr.jpg",{type:"image/jpeg"})]})); } catch(e) { return false; } })();

  function cleanPayMeta(v){
    const out={};
    if(!v||typeof v!=="object")return out;
    PAY_ACCOUNTS.forEach(a=>{
      const r=v[a.id];if(!r||typeof r!=="object")return;
      out[a.id]={name:String(r.name||"").trim().slice(0,80),number:String(r.number||"").trim().slice(0,40),note:String(r.note||"").trim().slice(0,160),updatedAt:isoStamp(r.updatedAt||"")||""};
    });
    return out;
  }
  function savePayMeta(){
    const keep={};Object.keys(payMeta).forEach(id=>{if(paySaved(id))keep[id]=payMeta[id];});
    payMeta=keep;
    return lsSet(KEYS.payMe,JSON.stringify(payMeta));
  }

  /* ----- IndexedDB: one store, key = account id, value = data URL ----- */
  function payDb(){
    if(!window.indexedDB)return Promise.reject(new Error("This browser cannot store pictures."));
    if(!payDb.open)payDb.open=new Promise((resolve,reject)=>{
      let req;try{req=indexedDB.open(PAY_DB,1);}catch(e){payDb.open=null;reject(new Error("Picture storage is not available here."));return;}
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(PAY_STORE))req.result.createObjectStore(PAY_STORE);};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>{payDb.open=null;reject(new Error("Picture storage is not available here."));};
    });
    return payDb.open;
  }
  async function payTx(mode,work){
    const db=await payDb();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(PAY_STORE,mode);work(tx.objectStore(PAY_STORE));
      tx.oncomplete=()=>resolve();
      tx.onerror=tx.onabort=()=>{const err=tx.error;reject(new Error(err&&err.name==="QuotaExceededError"?"There is not enough space on this device to save the picture.":"The picture could not be saved."));};
    });
  }
  const qrPut = (id,url) => payTx("readwrite",st=>st.put(url,id));
  const qrDel = id => payTx("readwrite",st=>st.delete(id));
  async function loadPayQr(){
    try{
      await payTx("readonly",st=>PAY_ACCOUNTS.forEach(a=>{const r=st.get(a.id);r.onsuccess=()=>{if(isQrDataUrl(r.result))payQr[a.id]=r.result;else delete payQr[a.id];};}));
    }catch(e){payProblem=`${e.message} Your account names and numbers still work.`;}
  }

  /* ----- A chosen picture is scaled down (longest side 1400 px) and saved as a JPEG on white ----- */
  function readQrPicture(file){
    return new Promise((resolve,reject)=>{
      if(!file)return reject(new Error("No picture was chosen."));
      if(file.type&&!/^image\//.test(file.type))return reject(new Error("Please choose a picture, such as a screenshot of your QR code."));
      if(file.size>25*1024*1024)return reject(new Error("That picture is larger than 25 MB."));
      const src=URL.createObjectURL(file),img=new Image();
      img.onload=()=>{
        try{
          const scale=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight,1));
          const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
          const c=document.createElement("canvas");c.width=w;c.height=h;
          const ctx=c.getContext("2d");ctx.fillStyle="#ffffff";ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality="high";ctx.drawImage(img,0,0,w,h);
          resolve(c.toDataURL("image/jpeg",0.92));
        }catch(e){reject(new Error("That picture could not be read."));}
        finally{URL.revokeObjectURL(src);}
      };
      img.onerror=()=>{URL.revokeObjectURL(src);reject(new Error("That picture could not be opened. Try a PNG or JPG screenshot."));};
      img.src=src;
    });
  }
  function dataUrlToFile(url,name){
    const comma=url.indexOf(","),mime=(url.slice(0,comma).match(/data:([^;]+)/)||[])[1]||"image/jpeg",bin=atob(url.slice(comma+1));
    const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    return new File([bytes],name,{type:mime});
  }
  async function copyText(text,btn){
    let ok=false;
    try{await navigator.clipboard.writeText(text);ok=true;}
    catch(e){const ta=document.createElement("textarea");ta.value=text;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;top:0;opacity:0";document.body.appendChild(ta);ta.select();try{ok=document.execCommand("copy");}catch(_){}ta.remove();}
    if(btn){const old=btn.dataset.label||btn.textContent;btn.dataset.label=old;btn.textContent=ok?"Copied":"Could not copy";setTimeout(()=>{btn.textContent=old;},1600);}
  }
  function sharePayQr(id){
    const a=payAccount(id),url=payQr[id];if(!a||!url)return;
    const m=payMeta[id]||{},file=dataUrlToFile(url,`${a.id}-qr.jpg`);
    // Build the file before calling share(): iPhone only allows share() straight after the tap.
    if(canShareFiles&&navigator.canShare({files:[file]})){
      navigator.share({files:[file],title:`${a.name} QR code`,text:[a.name,m.name,m.number].filter(Boolean).join(" · ")}).catch(()=>{});
      return;
    }
    const link=document.createElement("a");link.href=url;link.download=file.name;document.body.appendChild(link);link.click();link.remove();
  }

  /* ----- Pay me screen ----- */
  function payPicHTML(id){
    const pic=payDraftQr===null?payQr[id]:payDraftQr,a=payAccount(id);
    return `<div class="pay-preview">${pic?`<img src="${pic}" alt="Chosen ${escapeHTML(a.name)} QR picture">`:"<span>No QR picture yet</span>"}</div>
      <div class="pay-pic-actions"><label class="button button-outline pay-file">${pic?"Replace picture":"Choose QR picture"}<input type="file" accept="image/*" class="sr-only" data-pay-file="${id}"></label>${pic?`<button class="button button-quiet" type="button" data-pay-clearpic="${id}">Remove picture</button>`:""}</div>`;
  }
  function payEditorHTML(a){
    const m=payMeta[a.id]||{},saved=paySaved(a.id);
    return `<form class="pay-editor" data-pay-form="${a.id}" novalidate>
      <div class="pay-pic" data-pay-pic="${a.id}">${payPicHTML(a.id)}</div>
      <p class="pay-hint">Tip: in ${escapeHTML(a.name.replace(/\s*\(.*\)/,""))}, open your receive or QR screen, take a screenshot, then choose it here.</p>
      <div><label for="payName-${a.id}">Name on the account</label><input id="payName-${a.id}" maxlength="80" autocomplete="off" value="${escapeHTML(m.name||"")}" placeholder="As it appears to the sender"></div>
      <div><label for="payNumber-${a.id}">${escapeHTML(a.numberLabel||"Account number")}</label><input id="payNumber-${a.id}" maxlength="40" autocomplete="off" inputmode="numeric" value="${escapeHTML(m.number||"")}" placeholder="Optional"></div>
      <div><label for="payNote-${a.id}">Note</label><input id="payNote-${a.id}" maxlength="160" autocomplete="off" value="${escapeHTML(m.note||"")}" placeholder="Optional, e.g. savings account"></div>
      <div class="form-actions"><button class="button button-primary" type="submit">Save</button><button class="button button-quiet" type="button" data-pay-cancel>Cancel</button>${saved?`<button class="button button-quiet pay-remove" type="button" data-pay-remove="${a.id}">Remove ${escapeHTML(a.name)}</button>`:""}</div>
      <p class="form-message" role="status" aria-live="polite" data-pay-msg></p>
    </form>`;
  }
  function payCardHTML(a){
    const m=payMeta[a.id]||{},qr=payQr[a.id],editing=payEditing===a.id;
    const head=`<header class="pay-card__head">${payBadge(a)}<div><h3>${escapeHTML(a.name)}</h3><p>${escapeHTML(a.kind)}</p></div></header>`;
    if(editing)return `<article class="pay-card is-editing" data-pay-card="${a.id}" style="--pay:${a.color}">${head}${payEditorHTML(a)}</article>`;
    return `<article class="pay-card" data-pay-card="${a.id}" style="--pay:${a.color}">${head}
      ${qr?`<button class="pay-qr" type="button" data-pay-show="${a.id}" aria-label="Show the ${escapeHTML(a.name)} QR code full screen"><img src="${qr}" alt="${escapeHTML(a.name)} QR code"></button>`:'<p class="pay-noqr">No QR picture yet. Tap Edit to add one.</p>'}
      ${m.name||m.number?`<div class="pay-lines">${m.name?`<div class="pay-line"><span class="pay-label">Name</span><span class="pay-value">${escapeHTML(m.name)}</span></div>`:""}${m.number?`<div class="pay-line"><span class="pay-label">Number</span><span class="pay-value pay-num">${escapeHTML(m.number)}</span><button class="button button-quiet pay-copy" type="button" data-pay-copy="${a.id}" aria-label="Copy the ${escapeHTML(a.name)} number">Copy</button></div>`:""}</div>`:""}
      ${m.note?`<p class="pay-note">${escapeHTML(m.note)}</p>`:""}
      <div class="pay-actions">${qr?`<button class="button button-primary" type="button" data-pay-show="${a.id}">Show</button><button class="button button-outline" type="button" data-pay-share="${a.id}">${canShareFiles?"Share":"Save picture"}</button>`:""}<button class="button button-outline" type="button" data-pay-edit="${a.id}">Edit</button></div>
    </article>`;
  }
  function renderPayMe(){
    const body=$("payMeBody");if(!body)return;
    if(!payReady){body.innerHTML='<p class="chart-subtitle">Loading your QR codes…</p>';return;}
    const saved=PAY_ACCOUNTS.filter(a=>paySaved(a.id)),open=PAY_ACCOUNTS.filter(a=>!paySaved(a.id));
    body.innerHTML=`${payProblem?`<p class="pay-problem" role="alert">${escapeHTML(payProblem)}</p>`:""}
      ${saved.length?`<div class="pay-grid">${saved.map(payCardHTML).join("")}</div>`:'<div class="empty-state pay-empty"><span aria-hidden="true">🌱</span><h3>No accounts yet</h3><p>Pick one below and add its QR picture.</p></div>'}
      ${open.length?`<h3 class="pay-subhead">${saved.length?"Add another account":"Add an account"}</h3><div class="pay-add-list">${open.map(a=>payEditing===a.id?payCardHTML(a):`<div class="pay-add-row" style="--pay:${a.color}">${payBadge(a)}<div class="pay-add-name"><strong>${escapeHTML(a.name)}</strong><span>${escapeHTML(a.kind)}</span></div><button class="button button-outline" type="button" data-pay-edit="${a.id}" aria-label="Add ${escapeHTML(a.name)}">Add</button></div>`).join("")}</div>`:""}`;
    renderPayHome();
  }
  // Home: one tap from the front page to a full-screen QR code
  function renderPayHome(){
    const box=$("homePayMe");if(!box)return;
    const list=PAY_ACCOUNTS.filter(a=>payQr[a.id]);
    if(!list.length){box.innerHTML="";box.className="";return;}
    box.className="panel pay-home";
    box.innerHTML=`<div class="pay-home__top"><h2 class="pay-home__title">Pay me</h2><a class="pay-home__all" href="#/pay-me">All accounts</a></div><div class="pay-chips">${list.map(a=>`<button class="pay-chip" type="button" data-pay-show="${a.id}" aria-label="Show the ${escapeHTML(a.name)} QR code">${payBadge(a," pay-badge--sm")}<span>${escapeHTML(a.name)}</span></button>`).join("")}</div>`;
  }
  function openPayEditor(id){
    payEditing=id;payDraftQr=null;renderPayMe();
    const card=document.querySelector(`[data-pay-card="${id}"]`);
    if(card){card.scrollIntoView({block:"start",behavior:"smooth"});const f=card.querySelector("input:not([type=file])");if(f)setTimeout(()=>f.focus({preventScroll:true}),250);}
  }
  function closePayEditor(){const id=payEditing;payEditing="";payDraftQr=null;renderPayMe();const back=document.querySelector(`[data-pay-card="${id}"] [data-pay-edit], .pay-add-row [data-pay-edit="${id}"]`);if(back)back.focus({preventScroll:true});}
  async function savePayForm(form){
    const id=form.dataset.payForm,a=payAccount(id),msg=form.querySelector("[data-pay-msg]");
    const name=$(`payName-${id}`).value.trim(),number=$(`payNumber-${id}`).value.trim(),note=$(`payNote-${id}`).value.trim();
    const pic=payDraftQr===null?payQr[id]||"":payDraftQr;
    if(!pic&&!name&&!number){msg.textContent="Add a QR picture, a name or a number first.";msg.style.color="var(--bad)";return;}
    try{
      if(payDraftQr!==null){if(payDraftQr)await qrPut(id,payDraftQr);else await qrDel(id);}
    }catch(e){msg.textContent=e.message;msg.style.color="var(--bad)";return;}
    if(payDraftQr!==null){if(payDraftQr)payQr[id]=payDraftQr;else delete payQr[id];}
    payMeta[id]={name,number,note,updatedAt:new Date().toISOString()};
    const ok=savePayMeta();
    payEditing="";payDraftQr=null;renderPayMe();
    const card=document.querySelector(`[data-pay-card="${id}"]`);
    if(card){card.classList.add("is-fresh");card.scrollIntoView({block:"nearest"});const b=card.querySelector("[data-pay-show],[data-pay-edit]");if(b)b.focus({preventScroll:true});}
    if(!ok)alert(`${a.name} was saved, but the name and number could not be stored because this browser’s storage is full.`);
  }
  async function removePayAccount(id){
    const a=payAccount(id);
    if(!confirm(`Remove ${a.name} from Pay me? Its QR picture and details will be deleted from this device.`))return;
    try{await qrDel(id);}catch(e){}
    delete payQr[id];delete payMeta[id];savePayMeta();
    payEditing="";payDraftQr=null;renderPayMe();
  }
  function bindPayMe(){
    const view=$("payMeView");
    view.addEventListener("click",e=>{
      const t=e.target.closest("button");if(!t)return;
      if(t.dataset.payEdit)openPayEditor(t.dataset.payEdit);
      else if("payCancel" in t.dataset)closePayEditor();
      else if(t.dataset.payRemove)removePayAccount(t.dataset.payRemove);
      else if(t.dataset.payShare)sharePayQr(t.dataset.payShare);
      else if(t.dataset.payCopy)copyText((payMeta[t.dataset.payCopy]||{}).number||"",t);
      else if(t.dataset.payClearpic){payDraftQr="";const box=view.querySelector(`[data-pay-pic="${t.dataset.payClearpic}"]`);if(box)box.innerHTML=payPicHTML(t.dataset.payClearpic);}
    });
    view.addEventListener("change",async e=>{
      const input=e.target.closest("[data-pay-file]");if(!input)return;
      const id=input.dataset.payFile,form=input.closest("form"),msg=form&&form.querySelector("[data-pay-msg]");
      try{payDraftQr=await readQrPicture(input.files&&input.files[0]);if(msg){msg.textContent="Picture ready. Tap Save to keep it.";msg.style.color="var(--deep)";}}
      catch(err){if(msg){msg.textContent=err.message;msg.style.color="var(--bad)";}return;}
      const box=view.querySelector(`[data-pay-pic="${id}"]`);if(box)box.innerHTML=payPicHTML(id);
    });
    view.addEventListener("submit",e=>{const form=e.target.closest("[data-pay-form]");if(!form)return;e.preventDefault();savePayForm(form);});
    document.addEventListener("click",e=>{const t=e.target.closest("[data-pay-show]");if(t)openPayViewer(t.dataset.payShow);});
  }

  /* ----- Full-screen viewer: white card, big QR code, swipe-free Previous/Next between saved codes ----- */
  let payViewing = "", payViewerReturn = null;
  function payViewer(){
    let v=$("payViewer");if(v)return v;
    v=document.createElement("div");v.id="payViewer";v.className="pay-viewer";v.hidden=true;
    v.setAttribute("role","dialog");v.setAttribute("aria-modal","true");v.setAttribute("aria-labelledby","payViewerTitle");
    v.innerHTML=`<div class="pay-viewer__card"><div class="pay-viewer__top"><h2 id="payViewerTitle"></h2><button class="pay-viewer__close" type="button" data-pv="close" aria-label="Close">✕</button></div>
      <img class="pay-viewer__img" alt=""><p class="pay-viewer__name"></p><div class="pay-viewer__numrow"><p class="pay-viewer__num"></p><button class="button pay-viewer__btn" type="button" data-pv="copy">Copy number</button></div><p class="pay-viewer__note"></p>
      <div class="pay-viewer__nav"><button class="button pay-viewer__btn" type="button" data-pv="prev">‹ Previous</button><span class="pay-viewer__count"></span><button class="button pay-viewer__btn" type="button" data-pv="next">Next ›</button></div></div>`;
    document.body.appendChild(v);
    v.addEventListener("click",e=>{
      const b=e.target.closest("[data-pv]");
      if(e.target===v||b&&b.dataset.pv==="close")closePayViewer();
      else if(b&&b.dataset.pv==="prev")stepPayViewer(-1);
      else if(b&&b.dataset.pv==="next")stepPayViewer(1);
      else if(b&&b.dataset.pv==="copy")copyText((payMeta[payViewing]||{}).number||"",b);
    });
    document.addEventListener("keydown",e=>{
      if(v.hidden)return;
      if(e.key==="Escape"){e.preventDefault();closePayViewer();}
      else if(e.key==="ArrowLeft")stepPayViewer(-1);
      else if(e.key==="ArrowRight")stepPayViewer(1);
      else if(e.key==="Tab"){const f=[...v.querySelectorAll("button:not([hidden])")].filter(x=>x.offsetParent!==null);if(!f.length)return;const i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus();}}
    });
    window.addEventListener("hashchange",()=>closePayViewer(false));
    return v;
  }
  function paintPayViewer(){
    const v=payViewer(),a=payAccount(payViewing),m=payMeta[payViewing]||{},list=PAY_ACCOUNTS.filter(x=>payQr[x.id]),i=list.findIndex(x=>x.id===payViewing);
    v.querySelector(".pay-viewer__card").style.setProperty("--pay",a.color);
    v.querySelector("h2").innerHTML=`${payBadge(a," pay-badge--sm")} ${escapeHTML(a.name)}`;
    const img=v.querySelector("img");img.src=payQr[payViewing];img.alt=`${a.name} QR code`;
    const name=v.querySelector(".pay-viewer__name");name.textContent=m.name||"";name.hidden=!m.name;
    v.querySelector(".pay-viewer__num").textContent=m.number||"";v.querySelector(".pay-viewer__numrow").hidden=!m.number;
    const note=v.querySelector(".pay-viewer__note");note.textContent=m.note||"";note.hidden=!m.note;
    v.querySelector(".pay-viewer__nav").hidden=list.length<2;
    v.querySelector(".pay-viewer__count").textContent=`${i+1} of ${list.length}`;
  }
  function openPayViewer(id){
    if(!payQr[id])return;
    payViewerReturn=document.activeElement;payViewing=id;
    const v=payViewer();paintPayViewer();v.hidden=false;document.body.classList.add("pay-viewer-open");
    v.querySelector("[data-pv=close]").focus();
  }
  function stepPayViewer(dir){
    const list=PAY_ACCOUNTS.filter(x=>payQr[x.id]);if(list.length<2)return;
    const i=list.findIndex(x=>x.id===payViewing);payViewing=list[(i+dir+list.length)%list.length].id;paintPayViewer();
  }
  function closePayViewer(restoreFocus=true){
    const v=$("payViewer");if(!v||v.hidden)return;
    v.hidden=true;document.body.classList.remove("pay-viewer-open");payViewing="";
    if(restoreFocus&&payViewerReturn&&document.contains(payViewerReturn))payViewerReturn.focus({preventScroll:true});
  }

  /* ----- Backup: the JSON file carries every saved account, picture included ----- */
  async function payMeForBackup(){
    await payLoaded;
    const accounts={};
    PAY_ACCOUNTS.forEach(a=>{if(!paySaved(a.id))return;const m=payMeta[a.id]||{};accounts[a.id]={name:m.name||"",number:m.number||"",note:m.note||"",updatedAt:m.updatedAt||"",qr:payQr[a.id]||""};});
    return {accounts};
  }
  // Older backups have no payMe section and change nothing here. On merge, accounts already on this device win.
  async function applyImportedPayMe(section,merge){
    if(!section||typeof section!=="object"||!section.accounts||typeof section.accounts!=="object")return 0;
    await payLoaded;
    const meta=cleanPayMeta(section.accounts);let count=0;
    for(const a of PAY_ACCOUNTS){
      const m=meta[a.id];if(!m)continue;
      if(merge&&paySaved(a.id))continue;
      const qr=isQrDataUrl(section.accounts[a.id].qr)?section.accounts[a.id].qr:"";
      if(!qr&&!m.name&&!m.number)continue;
      try{if(qr)await qrPut(a.id,qr);else await qrDel(a.id);}catch(e){continue;}
      if(qr)payQr[a.id]=qr;else delete payQr[a.id];
      payMeta[a.id]=m;count++;
    }
    savePayMeta();renderPayMe();
    return count;
  }
  function initPayMe(){
    payMeta=cleanPayMeta(readJSON(KEYS.payMe));
    bindPayMe();
    payLoaded=loadPayQr().then(()=>{payReady=true;renderPayMe();});
  }

  /* =====================================================================================
     Version 2.3: updates arrive without reinstalling. An installed iPhone app resumes instead of
     reloading, so it checks for a new version each time it comes back to the screen, and reloads once
     when the new version takes over (later, if she is in the middle of typing).
     ===================================================================================== */
  function initUpdates(){
    if(!("serviceWorker" in navigator)||location.protocol==="file:")return;
    const sw=navigator.serviceWorker;
    let hadController=!!sw.controller;   // the very first install takes over without a reload; every later version reloads
    let reloading=false,waiting=false,lastCheck=Date.now();
    const busy=()=>{
      const el=document.activeElement,tag=(el&&el.tagName||"").toLowerCase();
      return payEditing||tag==="input"||tag==="textarea"||tag==="select"||!!($("expenseId").value||$("expenseItem").value.trim()||$("expensePrice").value);
    };
    const reload=()=>{if(reloading)return;reloading=true;location.reload();};
    sw.addEventListener("controllerchange",()=>{if(!hadController){hadController=true;return;}if(busy())waiting=true;else reload();});
    sw.register("./sw.js",{updateViaCache:"none"}).then(reg=>{
      document.addEventListener("visibilitychange",()=>{
        if(document.visibilityState==="hidden"){if(waiting)reload();return;}
        if(Date.now()-lastCheck<30000)return;
        lastCheck=Date.now();reg.update().catch(()=>{});
      });
    }).catch(err=>console.warn("Offline cache unavailable",err));
  }

  /* =====================================================================================
     App shell, shared with the other isaymotion apps: ☰ menu (docked sidebar on wide screens,
     drawer on phones and tablets), back/forward buttons, top-bar search, text size, theme,
     bottom tab bar, What's new and About. Screens are the .page-view blocks in index.html;
     the address after # picks which one shows, so the browser's own Back button works too.
     ===================================================================================== */
  const ROUTES = {
    home:{title:"",label:"Home",icon:"home",group:"Start"},
    "pay-me":{title:"Pay me",label:"Pay me",icon:"qr",group:"Start"},
    transactions:{title:"Transactions",label:"Transactions",icon:"list",group:"Your spending"},
    insights:{title:"Insights",label:"Insights",icon:"pie",group:"Your spending"},
    calendar:{title:"Calendar",label:"Calendar",icon:"calendar",group:"Your spending"},
    budget:{title:"Budget",label:"Budget",icon:"wallet",group:"Your spending"},
    income:{title:"Income",label:"Income",icon:"income",group:"Your spending"},
    trips:{title:"Trips",label:"Trips",icon:"plane",group:"Your spending"},
    subscriptions:{title:"Subscriptions",label:"Subscriptions",icon:"repeat",group:"Your spending",badge:"subs"},
    tools:{title:"Tools and backup",label:"Tools and backup",icon:"tools",group:"Your data"},
    "how-to-use":{title:"How to Use",label:"How to Use",icon:"help",group:"App"},
    "whats-new":{title:"What’s new",label:"What’s new",icon:"news",group:"App",badge:"news"},
    about:{title:"About",label:"About",icon:"info",group:"App"}
  };
  const LEGACY_ROUTES = {journal:"transactions",reports:"insights"};   // addresses used before version 2
  const ICONS = {
    home:'<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
    list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    pie:'<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    calendar:'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    tools:'<path d="M12 3v11m0 0l-4-4m4 4l4-4M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/>',
    wallet:'<path d="M4 7a2 2 0 0 1 2-2h11v3M4 7v10a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1H6a2 2 0 0 1-2-1zM16.5 13.5h.01"/>',
    news:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h6M9 16h6"/>',
    qr:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 20h.01M20 14v.01"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2.9-1.2 1.8M12 16.6v.4"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    repeat:'<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    income:'<path d="M12 3v10m0 0l-4-4m4 4l4-4"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/><path d="M8 17h8"/>',
    plane:'<path d="M21 3L3 10.5l7 2.5 2.5 7z"/><path d="M10 13l11-10"/>',
    external:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'
  };
  const navIcon = name => `<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||ICONS.info}</svg>`;
  const routeHash = name => name==="home" ? "#/" : `#/${name}`;
  let pendingAfter = null;
  let shellReady = false;

  function currentRoute(){
    let key=location.hash.replace(/^#\/?/,"").split("/")[0];
    try { key=decodeURIComponent(key); } catch(e) {}
    key=key.toLowerCase();
    if(LEGACY_ROUTES[key]) key=LEGACY_ROUTES[key];
    if(!key) return "home";
    return Object.prototype.hasOwnProperty.call(ROUTES,key) ? key : "missing";
  }
  // Go to a screen. `after` runs once that screen is showing (used to focus the form, for example).
  function go(name,after){
    if(!shellReady){ pendingAfter=after||null; return; }
    if(currentRoute()===name){ pendingAfter=after||null; route(); return; }
    pendingAfter=after||null;
    location.hash=routeHash(name);   // the hashchange listener calls route()
  }

  /* ----- Theme: match device / light / dark. Stored only when it is light or dark. ----- */
  const THEME_ICONS = {
    auto:'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
    dark:'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    light:'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  const THEME_NAMES = {auto:"Match device",light:"Light",dark:"Dark"};
  const darkMQ = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function getThemeMode(){ const t=lsGet(KEYS.theme); return t==="light"||t==="dark" ? t : "auto"; }
  function applyTheme(mode){
    const root=document.documentElement,dark=mode==="dark"||(mode==="auto"&&!!darkMQ&&darkMQ.matches);
    root.setAttribute("data-theme",dark?"dark":"light");root.setAttribute("data-theme-mode",mode);
    const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",dark?"#17251d":"#315b43");
    const btn=$("theme-btn"),label=`Theme: ${THEME_NAMES[mode]}`;
    btn.innerHTML=THEME_ICONS[mode];btn.setAttribute("aria-label",label);btn.setAttribute("title",label);
    document.querySelectorAll('input[name="theme"],input[name="panelTheme"]').forEach(r=>{r.checked=r.value===mode;});
  }
  function setTheme(mode){
    if(mode!=="light"&&mode!=="dark")mode="auto";
    if(mode==="auto")lsDel(KEYS.theme);else lsSet(KEYS.theme,mode);
    applyTheme(mode);
  }

  /* ----- Header height -> --top (the sidebar and the Aa panel sit under it) ----- */
  function setTopVar(){ const bar=document.querySelector(".topbar"); document.documentElement.style.setProperty("--top",`${bar?bar.offsetHeight:64}px`); }

  /* ----- Text size ----- */
  const TEXT_SIZES = [["90","Smaller"],["100","Default"],["112.5","Larger"],["125","Largest"]];
  function getTextSize(){ const v=lsGet(KEYS.textSize); return TEXT_SIZES.some(z=>z[0]===v) ? v : "100"; }
  function setTextSize(value){
    if(!TEXT_SIZES.some(z=>z[0]===value))value="100";
    if(value==="100")lsDel(KEYS.textSize);else lsSet(KEYS.textSize,value);
    document.documentElement.style.fontSize=value==="100"?"":`${value}%`;
    document.querySelectorAll('input[name="textSize"],input[name="aboutTextSize"]').forEach(r=>{r.checked=r.value===value;});
    setTopVar();
  }
  function segGroup(name,legend,options,current){
    return `<fieldset class="setting"><legend>${escapeHTML(legend)}</legend><div class="seg">${options.map(o=>`<label><input type="radio" name="${name}" value="${o[0]}"${o[0]===current?" checked":""}><span>${escapeHTML(o[1])}</span></label>`).join("")}</div></fieldset>`;
  }
  function initTextSize(){
    const btn=$("textSizeBtn"),panel=document.createElement("div");
    panel.className="text-size-panel";panel.id="textSizePanel";panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Display");
    document.body.appendChild(panel);
    const close=()=>{if(panel.hidden)return;panel.hidden=true;btn.setAttribute("aria-expanded","false");};
    const open=()=>{
      const cur=getTextSize();
      panel.innerHTML=`<div class="sheet__grip" aria-hidden="true"></div><div class="sheet__head"><h2 class="sheet__title">Display</h2><button type="button" class="sheet__done" data-close-panel>Done</button></div><p class="text-size-panel__title">Text size</p><div class="seg">${TEXT_SIZES.map((z,i)=>`<label><input type="radio" name="textSize" value="${z[0]}"${cur===z[0]?" checked":""}><span style="font-size:${(0.82+i*0.1).toFixed(2)}rem">${z[1]}</span></label>`).join("")}</div><p class="text-size-panel__title">Theme</p><div class="seg">${[["auto","Match device"],["light","Light"],["dark","Dark"]].map(m=>`<label><input type="radio" name="panelTheme" value="${m[0]}"${getThemeMode()===m[0]?" checked":""}><span>${m[1]}</span></label>`).join("")}</div>${window.Skins?Skins.pickerHTML("Colour"):""}`;
      panel.hidden=false;btn.setAttribute("aria-expanded","true");const f=panel.querySelector("input:checked");if(f)f.focus();
    };
    btn.addEventListener("click",e=>{e.stopPropagation();if(panel.hidden)open();else close();});
    window.openDisplayPanel=()=>setTimeout(open,0);
    panel.addEventListener("click",e=>{if(e.target.closest("[data-close-panel]")){close();btn.focus();}});
    panel.addEventListener("change",e=>{if(e.target.name==="panelTheme")setTheme(e.target.value);else if(e.target.name==="textSize")setTextSize(e.target.value);else if(e.target.name==="skin"&&window.Skins)Skins.set(e.target.value);});
    document.addEventListener("click",e=>{if(!panel.hidden&&!panel.contains(e.target)&&!btn.contains(e.target))close();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden){close();btn.focus();}});
    window.addEventListener("hashchange",close);
  }

  /* ----- In-app back/forward buttons: each history entry is stamped with its position ----- */
  const HIST_KEY = "little-garden-hist";
  let hist = {cur:0,max:0};
  const saveHist = () => { try { sessionStorage.setItem(HIST_KEY,JSON.stringify(hist)); } catch(e) {} };
  const stampHist = index => { try { history.replaceState({lgIdx:index},""); } catch(e) {} };
  function paintHist(){ $("nav-back").disabled=hist.cur<=0; $("nav-fwd").disabled=hist.cur>=hist.max; }
  function syncHist(){
    const st=history.state;
    if(st&&typeof st.lgIdx==="number"){hist.cur=st.lgIdx;if(hist.cur>hist.max)hist.max=hist.cur;}
    else{hist.cur+=1;hist.max=hist.cur;stampHist(hist.cur);}   // a new screen: anything that was ahead is discarded
    saveHist();paintHist();
  }
  function initHist(){
    try { const saved=JSON.parse(sessionStorage.getItem(HIST_KEY)); if(saved&&typeof saved.cur==="number"&&typeof saved.max==="number")hist=saved; } catch(e) {}
    const st=history.state;
    if(st&&typeof st.lgIdx==="number"){hist.cur=st.lgIdx;if(hist.max<hist.cur)hist.max=hist.cur;}
    else{hist={cur:0,max:0};stampHist(0);}
    saveHist();paintHist();
    $("nav-back").addEventListener("click",()=>{if(!$("nav-back").disabled)history.back();});
    $("nav-fwd").addEventListener("click",()=>{if(!$("nav-fwd").disabled)history.forward();});
    document.addEventListener("keydown",e=>{
      const tag=(e.target.tagName||"").toLowerCase(),typing=tag==="input"||tag==="textarea"||tag==="select"||e.target.isContentEditable;
      if(e.altKey&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&(e.key==="ArrowLeft"||e.key==="ArrowRight")){e.preventDefault();if(e.key==="ArrowLeft")history.back();else history.forward();}
    });
  }

  /* ----- Scroll position comes back on Back/Forward, and starts at the top on ordinary links ----- */
  const scrollMemo = {};
  let scrollKey = "home", fromHistory = false;

  /* ----- Menu ----- */
  const isDrawerMode = () => window.matchMedia("(max-width: 999px)").matches;
  function setMenuExpanded(open){ [$("menu-btn"),$("tab-menu")].forEach(b=>b.setAttribute("aria-expanded",open?"true":"false")); }
  function openDrawer(){
    if(!isDrawerMode())return;
    document.body.classList.add("drawer-open");$("nav-backdrop").hidden=false;setMenuExpanded(true);
    setTimeout(()=>$("nav-close").focus(),60);
  }
  function closeDrawer(){
    if(!document.body.classList.contains("drawer-open"))return;
    document.body.classList.remove("drawer-open");$("nav-backdrop").hidden=true;setMenuExpanded(false);
  }
  function otherApps(){
    if(!window.SHOW_OTHER_APPS||!Array.isArray(window.APP_LINKS))return [];
    const me=String(META.repo||"").toLowerCase();
    return window.APP_LINKS.filter(a=>a&&a.name&&/^https?:\/\//i.test(String(a.href||""))&&String(a.href).replace(/[?#].*$/,"").replace(/\/+$/,"").split("/").pop().toLowerCase()!==me);
  }
  function buildNav(){
    const cur=currentRoute(),groups=[];
    Object.keys(ROUTES).forEach(key=>{
      const r=ROUTES[key];let g=groups.find(x=>x.label===r.group);
      if(!g){g={label:r.group,items:[]};groups.push(g);}
      g.items.push(`<li><a class="nav-item${key===cur?" is-active":""}" href="${routeHash(key)}"${key===cur?' aria-current="page"':""}>${navIcon(r.icon)}<span>${escapeHTML(r.label)}</span>${r.badge?`<span class="badge" data-badge="${r.badge}" hidden></span>`:""}</a></li>`);
    });
    let html=groups.map(g=>`<div class="nav-group"><div class="nav-label">${escapeHTML(g.label)}</div><ul>${g.items.join("")}</ul></div>`).join("");
    const others=otherApps();
    if(others.length)html+=`<div class="nav-group"><div class="nav-label">Other apps</div><ul>${others.map(a=>`<li><a class="nav-item" href="${escapeHTML(a.href)}" target="_blank" rel="noopener">${navIcon("external")}<span>${escapeHTML(a.name)}</span><span class="sr-only"> (opens in a new tab)</span></a></li>`).join("")}</ul></div>`;
    html+=`<div class="nav-group nav-group--more"><ul><li><button type="button" class="nav-item" data-more="display"><span class="nav-item__aa" aria-hidden="true">A<small>A</small></span><span>Display</span></button></li></ul></div>`;
    $("sidenav-body").innerHTML=html;
    document.querySelectorAll(".tabbar a[data-tab]").forEach(tab=>{
      const on=tab.dataset.tab===cur;tab.classList.toggle("is-active",on);
      if(on)tab.setAttribute("aria-current","page");else tab.removeAttribute("aria-current");
    });
  }
  function initMenu(){
    $("menu-btn").addEventListener("click",openDrawer);
    $("tab-menu").addEventListener("click",()=>{if(document.body.classList.contains("drawer-open"))closeDrawer();else openDrawer();});
    $("nav-close").addEventListener("click",()=>{closeDrawer();$("menu-btn").focus();});
    $("nav-backdrop").addEventListener("click",closeDrawer);
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("drawer-open")){closeDrawer();$("menu-btn").focus();}});
    $("sidenav").addEventListener("click",e=>{if(e.target.closest("[data-more]")){closeDrawer();window.openDisplayPanel();}});
    $("sidenav").addEventListener("click",e=>{const a=e.target.closest("a");if(a&&(a.getAttribute("href")===routeHash(currentRoute())||a.target==="_blank"))closeDrawer();});
    /* ---------- Sidebar button: three views on iPad and desktop ----------
       Wide screens (sidebar docked, 1000px and up): sidebar shown -> sidebar hidden -> full screen -> shown.
       iPad portrait (721-999px, where the sidebar is a drawer): normal -> full screen -> normal.
       Full screen hides the top bar, sidebar, bottom tabs and chapter contents rail so only the page shows.
       A small floating button in the top-right corner (or Esc) brings everything back, out of the way of
       the page's own buttons. Full screen is never remembered across reloads: the app
       always opens with its navigation in place. */
    var VIEW_TEXT = { 'sidebar.hide': 'Hide the sidebar', 'sidebar.show': 'Show the sidebar', 'sidebar.focus': 'Full screen (hide all bars)', 'focus.exit': 'Exit full screen' };
    function t(k) { return VIEW_TEXT[k] || k; }
    var viewRoot = document.documentElement;
    var collapseBtn = document.getElementById('collapse-btn');
    var wideNav = window.matchMedia('(min-width: 1000px)');
    var ICON_PANEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.5 5v14" stroke="currentColor" stroke-width="2"/></svg>';
    var ICON_EXPAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var ICON_SHRINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var focusExit = document.createElement('button');
    focusExit.type = 'button'; focusExit.className = 'focus-exit'; focusExit.id = 'focus-exit'; focusExit.hidden = true;
    focusExit.innerHTML = ICON_SHRINK;
    document.body.appendChild(focusExit);
    var collapsedBeforeFocus = false, focusIdle = null;
    viewRoot.classList.toggle('nav-collapsed', lsGet(KEYS.navCollapsed) === "1");
    function inFocus() { return viewRoot.classList.contains('focus-mode'); }
    function nextView() {
      if (inFocus()) return 'show';
      if (wideNav.matches && !viewRoot.classList.contains('nav-collapsed')) return 'hide';
      return 'focus';
    }
    function labelCollapse() {
      var n = nextView(), key = n === 'hide' ? 'sidebar.hide' : n === 'focus' ? 'sidebar.focus' : 'sidebar.show';
      collapseBtn.setAttribute('aria-label', t(key));
      collapseBtn.setAttribute('title', t(key));
      collapseBtn.setAttribute('aria-expanded', String(!viewRoot.classList.contains('nav-collapsed') && !inFocus()));
      collapseBtn.innerHTML = n === 'hide' ? ICON_PANEL : ICON_EXPAND;
      focusExit.setAttribute('aria-label', t('focus.exit'));
      focusExit.setAttribute('title', t('focus.exit') + ' (Esc)');
    }
    function topPx() { return parseFloat(viewRoot.style.getPropertyValue('--top')) || 0; }
    /* Keep the line you were reading in the same place while the bars come and go. */
    function keepPlace(change) {
      var main = document.getElementById('main') || document.body, el = null, before = 0, gap = 0;
      if (window.scrollY > 0) {
        var r = main.getBoundingClientRect(), y0 = topPx();
        el = document.elementFromPoint(Math.min(Math.max(r.left + r.width / 2, 1), window.innerWidth - 1), y0 + 12);
        if (el && el.closest('.topbar, .sidenav, .focus-exit, .tabbar')) el = null;
        if (el) { before = el.getBoundingClientRect().top; gap = before - y0; }
      }
      change();
      if (el && el.isConnected) {
        var diff = el.getBoundingClientRect().top - (topPx() + gap);
        if (Math.abs(diff) > 1) window.scrollTo({ top: window.scrollY + diff, behavior: 'instant' });
      }
    }
    var standaloneApp = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
    function enterBrowserFullscreen() {   // also hides the browser's own bars where the browser allows it
      if (standaloneApp || fsElement()) return;
      var go = viewRoot.requestFullscreen || viewRoot.webkitRequestFullscreen;
      if (!go) return;
      try { var p = go.call(viewRoot); if (p && p.catch) p.catch(function () {}); } catch (e) { /* not allowed here: in-app full screen still works */ }
    }
    function leaveBrowserFullscreen() {
      if (!fsElement()) return;
      var stop = document.exitFullscreen || document.webkitExitFullscreen;
      try { var p = stop.call(document); if (p && p.catch) p.catch(function () {}); } catch (e) { /* already left */ }
    }
    function wakeExit() {
      if (!inFocus()) return;
      focusExit.classList.remove('is-idle');
      clearTimeout(focusIdle);
      focusIdle = setTimeout(function () { focusExit.classList.add('is-idle'); }, 2500);
    }
    function setNavView(v) {
      keepPlace(function () {
        if (v === 'focus') {
          if (document.body.classList.contains('drawer-open') && typeof closeDrawer === 'function') closeDrawer();
          collapsedBeforeFocus = viewRoot.classList.contains('nav-collapsed');
          viewRoot.classList.add('focus-mode', 'nav-collapsed');
          focusExit.hidden = false;
        } else {
          var collapsed = v === 'hidden' || (v === 'restore' && collapsedBeforeFocus);
          viewRoot.classList.remove('focus-mode');
          viewRoot.classList.toggle('nav-collapsed', collapsed);
          if (collapsed) lsSet(KEYS.navCollapsed, "1"); else lsDel(KEYS.navCollapsed);
          focusExit.hidden = true;
          focusExit.classList.remove('is-idle');
        }
        setTopVar();
      });
      if (v === 'focus') { enterBrowserFullscreen(); wakeExit(); } else leaveBrowserFullscreen();
      labelCollapse();
    }
    /* Leaving full screen: back to "sidebar shown" on wide screens (end of the cycle); elsewhere, as it was. */
    function exitFocus() { setNavView(wideNav.matches ? 'shown' : 'restore'); }
    collapseBtn.addEventListener('click', function () {
      var n = nextView();
      setNavView(n === 'hide' ? 'hidden' : n === 'focus' ? 'focus' : 'shown');
    });
    focusExit.addEventListener('click', function () { exitFocus(); collapseBtn.focus(); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !inFocus() || document.body.classList.contains('drawer-open') || document.querySelector('dialog[open]')) return;
      exitFocus(); collapseBtn.focus();
    });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) {
      document.addEventListener(ev, function () { if (!fsElement() && inFocus()) exitFocus(); });   // browser's own Esc / X
    });
    ['mousemove', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, wakeExit, { passive: true }); });
    if (wideNav.addEventListener) wideNav.addEventListener('change', labelCollapse); else if (wideNav.addListener) wideNav.addListener(labelCollapse);
    labelCollapse();
    /* Keyboard: Ctrl/Cmd+\ presses the sidebar button (shown -> hidden -> full screen -> shown);
       "/" jumps to the search box from anywhere that is not a text field. */
    document.addEventListener('keydown', function (e) {
      if (e.key === '\\' && (e.ctrlKey || e.metaKey) && !e.altKey) {
        if (inFocus()) { e.preventDefault(); exitFocus(); return; }
        if (collapseBtn.offsetParent !== null) { e.preventDefault(); collapseBtn.click(); }
        return;
      }
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      var tg = e.target, tag = tg && tg.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tg && tg.isContentEditable)) return;
      var q = document.getElementById('q');
      if (!q) return;
      e.preventDefault();
      if (inFocus()) exitFocus();
      if (document.body.classList.contains('drawer-open') && typeof closeDrawer === 'function') closeDrawer();
      q.focus(); if (q.select) q.select();
    });
  }

  /* ----- What's new: the badge counts entries newer than the last one you opened ----- */
  const latestNews = () => CHANGELOG.length ? String(CHANGELOG[0].version) : "";
  function seenNews(){
    let seen=lsGet(KEYS.seenNews);
    if(seen===null){
      // A first-time visitor starts up to date. Someone who already has expenses saved is coming from an
      // earlier version, so everything after the first release counts as new for them.
      seen=expenses.length&&CHANGELOG.length>1?String(CHANGELOG[CHANGELOG.length-1].version):latestNews();
      lsSet(KEYS.seenNews,seen);
    }
    return seen;
  }
  function unseenNews(){
    const seen=seenNews(),out=[];
    for(const entry of CHANGELOG){if(String(entry.version)===seen)return out;out.push(entry);}
    return out;
  }
  function updateBadges(){
    const n=unseenNews().length;
    document.querySelectorAll('[data-badge="news"]').forEach(el=>{el.textContent=String(n);el.hidden=!n;});
    const due=subsSoon().length;
    document.querySelectorAll('[data-badge="subs"]').forEach(el=>{el.textContent=String(due);el.hidden=!due;});
  }
  const NEWS_TYPES = {feature:"New",update:"Improved",correction:"Fixed"};
  function renderNews(){
    const fresh=new Set(unseenNews().map(e=>String(e.version)));
    const fmt=iso=>{const d=new Date(`${iso}T00:00:00`);return Number.isNaN(d.getTime())?String(iso||""):d.toLocaleDateString("en-PH",{month:"long",day:"numeric",year:"numeric"});};
    $("newsView").innerHTML=`<section class="panel news-panel"><div class="section-heading"><div><p class="eyebrow">FRESH FROM THE GARDEN</p><h2>What’s new</h2><p class="chart-subtitle">Every change to Little Garden, newest first.</p></div><span aria-hidden="true" class="leaf-badge">✿</span></div>${
      CHANGELOG.map(entry=>`<article class="news__entry${fresh.has(String(entry.version))?" is-new":""}"><div class="news__date"><span>${escapeHTML(fmt(entry.date))}</span><span class="news__ver">Version ${escapeHTML(entry.version)}</span>${fresh.has(String(entry.version))?'<span class="news__new">New</span>':""}</div><div class="news__body"><h3>${escapeHTML(entry.title)}</h3><ul>${
        (entry.items||[]).map(it=>{const type=NEWS_TYPES[it.type]?it.type:"feature";return `<li><span class="news__type news__type--${type}">${NEWS_TYPES[type]}</span><span class="news__text">${escapeHTML(it.text)}${it.href&&/^#\//.test(it.href)?` <a href="${escapeHTML(it.href)}">Open</a>`:""}</span></li>`;}).join("")
      }</ul></div></article>`).join("")||'<p class="chart-subtitle">Nothing here yet.</p>'
    }<p class="news__note">Found a bug or have an idea? Write to <a href="mailto:isaymotion@gmail.com">isaymotion@gmail.com</a>.</p></section>`;
    lsSet(KEYS.seenNews,latestNews());   // opening the page marks everything as seen
  }
  function renderAbout(){
    $("aboutView").innerHTML=`<section class="panel about-panel"><div class="section-heading"><div><p class="eyebrow">ABOUT THIS APP</p><h2>${escapeHTML(META.name)}</h2><p class="chart-subtitle">${escapeHTML(META.tagline||"")} · Version ${escapeHTML(META.version||"")}</p></div><span aria-hidden="true" class="leaf-badge">❀</span></div>
      <p class="about-text">A private monthly expense journal in Philippine pesos. Your entries stay in this browser on this device. There is no account, no server and no tracking, and the app keeps working offline once it has loaded.</p>
      <p class="about-text">Because everything is stored here, clearing this browser’s site data erases it. Export a backup now and then from <a href="#/tools">Tools and backup</a>.</p>
      <h3 class="about-h">Settings</h3>
      <div class="about-card">${segGroup("theme","Theme",[["auto","Match device"],["light","Light"],["dark","Dark"]],getThemeMode())}${segGroup("aboutTextSize","Text size",TEXT_SIZES,getTextSize())}${window.Skins?Skins.pickerHTML("Colour"):""}</div>
      <h3 class="about-h">Tips</h3>
      <ul class="about-list">
        <li>Tap ☰ for every screen. The arrows beside it go back and forward, and so does your phone’s Back button.</li>
        <li>Search from the top bar on any screen. It looks through descriptions, notes, categories, dates and amounts.</li>
        <li>On Insights, tap a chart slice, a top expense or a heatmap square to open the matching entries.</li>
        <li>On Calendar, tap a day to see it, then add an expense for that day.</li>
        <li>On a phone, tap the round + button to add an expense. Tap ↻ beside any entry to add it again for today.</li>
        <li>Set a monthly budget, recurring expenses (weekly, monthly, every 3 months or yearly), and your own payment methods in <a href="#/budget">Budget</a>, and what you receive, by category, in <a href="#/income">Income</a>. Home then shows how the month is going.</li>
        <li>Going away? Add the trip in <a href="#/trips">Trips</a> with its currency and your exchange rate. While you are there you can type prices in that currency, and they are saved in pesos.</li>
        <li>In <a href="#/tools">Tools and backup</a>, “Save to Files or iCloud” sends your backup to the iPhone share sheet.</li>
        <li>Keep your GCash, Maya and bank QR codes in <a href="#/pay-me">Pay me</a>. Tap Show to put one full screen for scanning, or Share to send it in a chat.</li>
        <li>Start typing a description you have used before and pick it from the list. The category fills in for you.</li>
        <li>To install on iPhone or iPad, open this page in Safari, tap Share, then Add to Home Screen.</li>
      </ul>
      <section class="panel support-card" aria-labelledby="supportTitleAbout"><h2 id="supportTitleAbout">Enjoying Little Garden?</h2><p>It is free, with no ads and no tracking. If it helps you, you can buy me a coffee.</p><p><a class="btn" href="https://ko-fi.com/isaymotion" target="_blank" rel="noopener">♥ Support on Ko-fi</a></p></section>
      <p class="about-text about-credit">App created by Isabella Navarro, MD. Latest version December 2026. <a href="mailto:isaymotion@gmail.com">isaymotion@gmail.com</a></p>
    </section>`;
  }

  /* ----- Router ----- */
  function route(opts={}){
    closeDrawer();
    const name=currentRoute();
    scrollMemo[scrollKey]=window.scrollY;   // the screen we are leaving
    const restoreY=fromHistory&&name!==scrollKey&&Object.prototype.hasOwnProperty.call(scrollMemo,name)?scrollMemo[name]:null;
    scrollKey=name;fromHistory=false;
    if(name==="whats-new")renderNews();
    if(name==="how-to-use")$("howtoView").innerHTML=window.HowTo?HowTo.page(location.hash.split("/")[2]):"";
    if(name==="about")renderAbout();
    if(name==="budget")fillBudgetForm(true);
    if(name==="pay-me")renderPayMe();
    if(name==="trips")renderTrips();
    if(name==="subscriptions")renderSubs();
    document.body.dataset.route=name;
    if(name!=="home"&&isPhone()&&!$("expenseId").value&&!$("expenseItem").value.trim()&&!$("expensePrice").value&&expenses.length)setEntryOpen(false);
    document.querySelectorAll(".page-view").forEach(view=>{const on=view.dataset.view===name;view.hidden=!on;view.classList.toggle("is-active",on);});
    const title=name==="missing"?"Page not found":ROUTES[name].title;
    document.title=title?`${title} — Little Garden`:"Little Garden — Expense Tracker";
    buildNav();updateBadges();
    if(opts.focus&&document.activeElement!==$("q"))$("main").focus({preventScroll:true});
    const after=pendingAfter;pendingAfter=null;
    if(name==="insights")scrollFlowChart();
    if(restoreY!==null&&!after)window.requestAnimationFrame(()=>window.scrollTo(0,restoreY));
    else window.scrollTo(0,0);
    if(after)after();
  }

  /* ----- Top-bar search: works from any screen and lists the matches in Transactions ----- */
  function initSearch(){
    const q=$("q"),isPhone=()=>window.matchMedia("(max-width: 720px)").matches;
    /* Phones: the field sits behind the search icon and opens over the bar; the matches show in Transactions below it. */
    const closeSearch=()=>document.body.classList.remove("search-open");
    window.openSearch=()=>{if(isPhone())document.body.classList.add("search-open");q.focus();q.select();};
    $("search-btn").addEventListener("click",window.openSearch);
    $("search-cancel").addEventListener("click",()=>{if(q.value){q.value="";$("searchInput").value="";renderExpenses();}closeSearch();$("search-btn").focus();});
    window.addEventListener("hashchange",()=>{if(currentRoute()!=="transactions")closeSearch();});
    q.addEventListener("input",()=>{
      if(currentRoute()==="transactions"){$("searchInput").value=q.value;renderExpenses();}
      else{setJournalFilters({query:q.value});go("transactions");}
    });
    q.addEventListener("keydown",e=>{
      if(e.key==="Enter"){e.preventDefault();if(currentRoute()!=="transactions"){setJournalFilters({query:q.value});go("transactions");}q.blur();closeSearch();}
      else if(e.key==="Escape"&&q.value){e.preventDefault();q.value="";$("searchInput").value="";renderExpenses();}
    });
    document.addEventListener("keydown",e=>{
      const tag=(e.target.tagName||"").toLowerCase();
      if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&tag!=="input"&&tag!=="textarea"&&tag!=="select"&&!e.target.isContentEditable){e.preventDefault();window.openSearch();}
    });
  }

  /* ----- Phone tab bar: slides away while you scroll down, comes back when you scroll up ----- */
  function initTabbar(){
    let lastY=window.scrollY,hold=0,ticking=false;
    const show=()=>{if(document.body.classList.contains("tabbar-hidden"))document.body.classList.remove("tabbar-hidden");};
    const hide=()=>{if(!document.body.classList.contains("tabbar-hidden"))document.body.classList.add("tabbar-hidden");};
    const update=()=>{
      ticking=false;
      const y=window.scrollY,dy=y-lastY,max=document.documentElement.scrollHeight-window.innerHeight,a=document.activeElement;
      const typing=!!(a&&a.matches&&a.matches("input, textarea, select"));
      if(Date.now()<hold||document.body.classList.contains("drawer-open")||typing||y<80||y>max-80){show();lastY=y;}
      else if(dy>10){hide();lastY=y;}
      else if(dy<-6){show();lastY=y;}
    };
    window.addEventListener("scroll",()=>{if(!ticking){ticking=true;window.requestAnimationFrame(update);}},{passive:true});
    window.addEventListener("hashchange",()=>{hold=Date.now()+700;show();});
    document.addEventListener("focusin",e=>{if(e.target.matches&&e.target.matches("input, textarea, select"))show();});
  }

  function initShell(){
    applyTheme(getThemeMode());
    if(window.Skins)Skins.init({get:()=>lsGet(KEYS.skin)||"app",set:v=>{if(v==="app")lsDel(KEYS.skin);else lsSet(KEYS.skin,v);}});
    $("theme-btn").addEventListener("click",()=>setTheme({auto:"light",light:"dark",dark:"auto"}[getThemeMode()]));
    if(darkMQ){const onDevice=()=>applyTheme(getThemeMode());if(darkMQ.addEventListener)darkMQ.addEventListener("change",onDevice);else if(darkMQ.addListener)darkMQ.addListener(onDevice);}
    setTopVar();window.addEventListener("resize",setTopVar);
    initTextSize();initHist();initMenu();initSearch();initTabbar();renderUndoImport();
    if("scrollRestoration" in history)history.scrollRestoration="manual";
    window.addEventListener("popstate",e=>{fromHistory=!!(e.state&&typeof e.state.lgIdx==="number");});
    window.addEventListener("hashchange",()=>{syncHist();route({focus:true});});
    $("main").addEventListener("change",e=>{
      if(e.target.name==="skin"&&window.Skins)Skins.set(e.target.value);
      else if(e.target.name==="theme")setTheme(e.target.value);
      else if(e.target.name==="aboutTextSize")setTextSize(e.target.value);
    });
    shellReady=true;
    const after=pendingAfter;pendingAfter=null;
    route();
    if(after)after();
  }

  init();
})();