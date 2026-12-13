function reports(){
  const today=dateKey();
  const start=document.getElementById('reportStart')?.value||today;
  const end=document.getElementById('reportEnd')?.value||today;
  const rows=db.entries.filter(e=>e.date>=start&&e.date<=end);
  const t=totals(rows),paid=rows.reduce((n,e)=>n+Number(e.paid||0),0);
  const morning=rows.filter(e=>e.shift==='Morning').reduce((n,e)=>n+e.qty,0);
  const evening=rows.filter(e=>e.shift==='Evening').reduce((n,e)=>n+e.qty,0);
  document.getElementById('view').innerHTML=
    '<div class="pagehead"><div><h2>Reports & Analytics</h2><div class="sub">Collection and payment summary</div></div><button class="btn outline" onclick="exportCSV()">Export CSV</button></div>'+
    '<div class="panel"><div class="formgrid"><div class="field"><label>FROM DATE</label><input id="reportStart" type="date" value="'+start+'" onchange="reports()"></div><div class="field"><label>TO DATE</label><input id="reportEnd" type="date" value="'+end+'" onchange="reports()"></div></div></div>'+
    '<div class="grid section"><div class="kpi blue"><div class="label">Milk Collected</div><strong>'+t.litres.toFixed(1)+' L</strong><small>'+rows.length+' entries</small></div><div class="kpi purple"><div class="label">Total Bill</div><strong>'+money(t.bill)+'</strong><small>Selected period</small></div><div class="kpi green"><div class="label">Amount Paid</div><strong>'+money(paid)+'</strong><small>Entry payments</small></div><div class="kpi red"><div class="label">Unpaid Amount</div><strong>'+money(Math.max(0,t.bill-paid))+'</strong><small>Entry-based estimate</small></div></div>'+
    '<section class="section panel"><h3 class="section-title">Shift Summary</h3><div class="rowitem"><b>☀️ Morning</b><b>'+morning.toFixed(1)+' L</b></div><div class="rowitem"><b>🌙 Evening</b><b>'+evening.toFixed(1)+' L</b></div></section>'+
    '<section class="section panel"><h3 class="section-title">Customer-wise Collection</h3>'+db.customers.map(c=>{const a=rows.filter(e=>e.customerId===c.id),q=a.reduce((n,e)=>n+e.qty,0),v=a.reduce((n,e)=>n+e.bill,0);return q?'<div class="rowitem"><b>'+esc(c.name)+'</b><div class="right"><b>'+q.toFixed(1)+' L</b><small>'+money(v)+'</small></div></div>':''}).join('')+'</section>'+
    '<section class="section panel"><h3 class="section-title">Entries</h3>'+(rows.length?rows.slice().reverse().map(entryRow).join(''):'<div class="empty">No entries for this date range.</div>')+'</section>';
}
function exportCSV(){
  const rows=[['Date','Shift','Customer','Customer ID','Milk','Quantity (L)','Rate','Bill','Paid','Status'],...db.entries.map(e=>[e.date,e.shift,(cust(e.customerId)||{}).name||'',e.customerId,e.milk,e.qty,e.rate,e.bill,e.paid,e.status])];
  const csv=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
  downloadFile(csv,'milk-centre-report.csv','text/csv;charset=utf-8');toast('CSV report downloaded');
}
function settings(){
  document.getElementById('view').innerHTML=
    '<div class="pagehead"><div><h2>Settings & Data Backup</h2><div class="sub">Centre details and local data management</div></div></div>'+
    '<section class="panel"><h3 class="section-title">Centre Details</h3><div class="formgrid"><div class="field full"><label>CENTRE NAME</label><input id="centreNameInput" value="'+esc(db.name)+'"></div><div class="field"><label>BUFFALO RATE (₹/L)</label><input id="settingsBuffalo" type="number" min="0" value="'+db.rates.Buffalo+'"></div><div class="field"><label>COW RATE (₹/L)</label><input id="settingsCow" type="number" min="0" value="'+db.rates.Cow+'"></div><div class="field full"><button class="btn" onclick="saveSettings()">Save Settings</button></div></div></section>'+
    '<section class="section panel"><h3 class="section-title">Backup & Restore</h3><p class="sub">Records are stored in this browser on this device. Download a backup regularly.</p><div class="actions"><button class="btn greenbtn" onclick="backupData()">⬇ Download Full Backup</button><button class="btn outline" onclick="document.getElementById(\'restoreFile\').click()">Restore Backup</button><input id="restoreFile" class="hidden" type="file" accept="application/json,.json" onchange="restoreBackup(this.files[0])"></div><div class="divider"></div><p class="sub">Cloud sync between different devices is not enabled in this version.</p></section>';
}
function saveSettings(){
  const name=document.getElementById('centreNameInput').value.trim(),b=Number(document.getElementById('settingsBuffalo').value),c=Number(document.getElementById('settingsCow').value);
  if(!name||b<=0||c<=0){toast('Enter a centre name and valid milk rates');return;}
  db.name=name;db.rates={Buffalo:b,Cow:c};save();render();toast('Settings saved');
}
function downloadFile(content,name,type){
  const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
function backupData(){
  downloadFile(JSON.stringify({format:'ramanjaneyulu-milk-centre-backup',version:1,exportedAt:new Date().toISOString(),data:db},null,2),'ramanjaneyulu-milk-centre-backup.json','application/json');
  toast('Backup downloaded');
}
function restoreBackup(file){
  if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const parsed=JSON.parse(reader.result),d=parsed.data;
      if(parsed.format!=='ramanjaneyulu-milk-centre-backup'||!d||!Array.isArray(d.customers)||!Array.isArray(d.entries)||!Array.isArray(d.payments)||!d.rates)throw new Error('Invalid backup');
      if(!confirm('Restore this backup? Current browser records will be replaced.'))return;
      db={name:String(d.name||'Ramanjaneyulu Milk Centre'),rates:{Buffalo:Number(d.rates.Buffalo)||seed.rates.Buffalo,Cow:Number(d.rates.Cow)||seed.rates.Cow},customers:d.customers,entries:d.entries,payments:d.payments};
      save();selectedCustomer='';amountPaid='';go('dashboard');toast('Backup restored successfully');
    }catch(e){toast('Backup file is invalid or unsupported');}
  };
  reader.readAsText(file);
}