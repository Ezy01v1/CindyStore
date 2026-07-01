(function(){
  'use strict';

  var STORAGE_KEY = 'controlEnviosData_v1';

  var ESTADOS = {
    enviado:      { label:'Enviado',      icon:'✅', color:'var(--green)',   bg:'var(--green-bg)' },
    en_camino:    { label:'En camino',    icon:'🚚', color:'var(--blue)',    bg:'var(--blue-bg)' },
    pendiente:    { label:'Pendiente',    icon:'⏳', color:'var(--orange)',  bg:'var(--orange-bg)' },
    por_enviar:   { label:'Por enviar',   icon:'📝', color:'var(--mustard)', bg:'var(--mustard-bg)' },
    recordatorio: { label:'Recordatorio', icon:'🔔', color:'var(--alert)',   bg:'var(--alert-bg)' }
  };
  var ESTADO_ORDER = ['enviado','en_camino','pendiente','por_enviar','recordatorio'];

  var state = {
    shipments: load(),
    editingId: null,
    filter: 'todos',
    search: ''
  };

  // ---------- storage ----------
  function load(){
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch(e){ return []; }
  }
  function persist(){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.shipments));
  }
  function uid(){
    return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,8);
  }
  function nextNumero(){
    var max = 0;
    state.shipments.forEach(function(s){ if (s.numero > max) max = s.numero; });
    return max + 1;
  }
  function pad3(n){ return String(n).padStart(3,'0'); }

  // ---------- formatting ----------
  function formatCurrency(n){
    var v = Number(n) || 0;
    return 'L ' + v.toLocaleString('es-HN', {minimumFractionDigits:2, maximumFractionDigits:2});
  }
  function displayDate(iso){
    if(!iso) return '';
    var parts = iso.split('-');
    if(parts.length !== 3) return iso;
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }
  function escapeHtml(str){
    return String(str == null ? '' : str)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
  function todayIso(){
    var d = new Date();
    var m = String(d.getMonth()+1).padStart(2,'0');
    var day = String(d.getDate()).padStart(2,'0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  // ---------- rendering ----------
  function render(){
    renderStats();
    renderFilters();
    renderList();
  }

  function renderStats(){
    var el = document.getElementById('statsRow');
    var counts = {};
    ESTADO_ORDER.forEach(function(k){ counts[k]=0; });
    state.shipments.forEach(function(s){ if(counts[s.estado] !== undefined) counts[s.estado]++; });
    var html = '';
    ESTADO_ORDER.forEach(function(key){
      var cfg = ESTADOS[key];
      html += '<div class="stat-chip">' +
                '<span class="dot" style="background:' + cfg.color + '"></span>' +
                '<span class="n">' + counts[key] + '</span>' +
                '<span class="l">' + cfg.label + '</span>' +
              '</div>';
    });
    el.innerHTML = html;
  }

  function renderFilters(){
    var el = document.getElementById('filterChips');
    var total = state.shipments.length;
    var chips = [{ key:'todos', label:'Todos (' + total + ')' }];
    ESTADO_ORDER.forEach(function(key){
      var n = state.shipments.filter(function(s){ return s.estado === key; }).length;
      chips.push({ key:key, label: ESTADOS[key].icon + ' ' + ESTADOS[key].label + ' (' + n + ')' });
    });
    el.innerHTML = chips.map(function(c){
      var active = c.key === state.filter ? ' active' : '';
      return '<button type="button" class="fchip' + active + '" data-filter="' + c.key + '">' + c.label + '</button>';
    }).join('');
    Array.prototype.forEach.call(el.querySelectorAll('.fchip'), function(btn){
      btn.addEventListener('click', function(){
        state.filter = btn.getAttribute('data-filter');
        render();
      });
    });
  }

  function getFiltered(){
    var term = state.search.trim().toLowerCase();
    return state.shipments
      .filter(function(s){
        if (state.filter !== 'todos' && s.estado !== state.filter) return false;
        if (!term) return true;
        return (s.nombre||'').toLowerCase().indexOf(term) > -1 ||
               (s.telefono||'').toLowerCase().indexOf(term) > -1 ||
               (s.guia||'').toLowerCase().indexOf(term) > -1;
      })
      .sort(function(a,b){
        if (a.fecha === b.fecha) return b.numero - a.numero;
        return a.fecha < b.fecha ? 1 : -1;
      });
  }

  function renderList(){
    var el = document.getElementById('list');
    var items = getFiltered();

    if (items.length === 0){
      el.innerHTML = '<div class="empty" style="grid-column:1/-1">' +
        '<div class="glyph">📦</div>' +
        '<strong>' + (state.shipments.length === 0 ? 'Aún no tienes envíos registrados' : 'No hay envíos con ese filtro') + '</strong>' +
        '<p>' + (state.shipments.length === 0 ? 'Toca el botón “+” para registrar el primero.' : 'Prueba con otra búsqueda o estado.') + '</p>' +
      '</div>';
      return;
    }

    el.innerHTML = items.map(function(s){
      var cfg = ESTADOS[s.estado] || ESTADOS.pendiente;
      var productosHtml = (s.productos||'').split('\n').filter(Boolean).map(function(p){
        return escapeHtml(p);
      }).join('<br>');

      return '<article class="card" data-id="' + s.id + '">' +
        '<div class="card-top">' +
          '<div>' +
            '<div class="card-num">N° ' + pad3(s.numero) + '</div>' +
            '<p class="card-name">' + escapeHtml(s.nombre) + '</p>' +
            '<div class="card-date">' + displayDate(s.fecha) + '</div>' +
          '</div>' +
          '<span class="badge" style="color:' + cfg.color + ';background:' + cfg.bg + '">' + cfg.icon + ' ' + cfg.label + '</span>' +
        '</div>' +
        (s.telefono ? '<div class="card-row"><span class="ic">📞</span><a href="tel:' + escapeHtml(s.telefono) + '">' + escapeHtml(s.telefono) + '</a></div>' : '') +
        (s.ciudad ? '<div class="card-row"><span class="ic">📍</span>' + escapeHtml(s.ciudad) + '</div>' : '') +
        (productosHtml ? '<div class="card-products">' + productosHtml + '</div>' : '') +
        '<div class="card-foot">' +
          '<div class="card-total">' + formatCurrency(s.total) + '</div>' +
          '<div class="card-method">' + escapeHtml(s.metodoEnvio || '–') + (s.guia ? '<br>Guía: ' + escapeHtml(s.guia) : '') + '</div>' +
        '</div>' +
        (s.observaciones ? '<div class="card-note">🔔 ' + escapeHtml(s.observaciones) + '</div>' : '') +
        '<div class="card-actions">' +
          '<button type="button" data-action="edit" data-id="' + s.id + '">✏️ Editar</button>' +
          '<button type="button" class="danger" data-action="delete" data-id="' + s.id + '">🗑️ Eliminar</button>' +
        '</div>' +
      '</article>';
    }).join('');

    Array.prototype.forEach.call(el.querySelectorAll('[data-action="edit"]'), function(btn){
      btn.addEventListener('click', function(){ openSheet(btn.getAttribute('data-id')); });
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-action="delete"]'), function(btn){
      btn.addEventListener('click', function(){ handleDelete(btn.getAttribute('data-id')); });
    });
  }

  // ---------- estado picker ----------
  function renderEstadoGrid(selected){
    var el = document.getElementById('estadoGrid');
    el.innerHTML = ESTADO_ORDER.map(function(key){
      var cfg = ESTADOS[key];
      var isSel = key === selected;
      var style = isSel ? ('background:' + cfg.color + ';border-color:' + cfg.color) : '';
      return '<button type="button" class="estado-opt' + (isSel?' sel':'') + '" style="' + style + '" data-estado="' + key + '">' +
        cfg.icon + ' ' + cfg.label + '</button>';
    }).join('');
    Array.prototype.forEach.call(el.querySelectorAll('.estado-opt'), function(btn){
      btn.addEventListener('click', function(){
        document.getElementById('f-estado').value = btn.getAttribute('data-estado');
        renderEstadoGrid(btn.getAttribute('data-estado'));
      });
    });
  }

  // ---------- sheet (form) ----------
  var overlay = document.getElementById('overlay');
  var sheet = document.getElementById('sheet');
  var form = document.getElementById('shipmentForm');

  function openSheet(id){
    state.editingId = id || null;
    var item = id ? state.shipments.find(function(s){ return s.id === id; }) : null;

    document.getElementById('sheetTitle').textContent = item ? ('Editar envío N° ' + pad3(item.numero)) : 'Nuevo envío';
    document.getElementById('f-fecha').value = item ? item.fecha : todayIso();
    document.getElementById('f-nombre').value = item ? item.nombre : '';
    document.getElementById('f-telefono').value = item ? item.telefono : '';
    document.getElementById('f-ciudad').value = item ? item.ciudad : '';
    document.getElementById('f-productos').value = item ? item.productos : '';
    document.getElementById('f-total').value = item ? item.total : '';
    document.getElementById('f-metodo').value = item ? item.metodoEnvio : '';
    document.getElementById('f-guia').value = item ? item.guia : '';
    document.getElementById('f-obs').value = item ? item.observaciones : '';
    document.getElementById('f-estado').value = item ? item.estado : 'por_enviar';
    renderEstadoGrid(item ? item.estado : 'por_enviar');

    overlay.classList.add('open');
    sheet.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeSheet(){
    overlay.classList.remove('open');
    sheet.classList.remove('open');
    document.body.style.overflow = '';
    state.editingId = null;
  }

  form.addEventListener('submit', function(e){
    e.preventDefault();
    var estado = document.getElementById('f-estado').value;
    if (!estado){ alert('Selecciona un estado para el envío.'); return; }

    var data = {
      fecha: document.getElementById('f-fecha').value,
      nombre: document.getElementById('f-nombre').value.trim(),
      telefono: document.getElementById('f-telefono').value.trim(),
      ciudad: document.getElementById('f-ciudad').value.trim(),
      productos: document.getElementById('f-productos').value.trim(),
      total: parseFloat(document.getElementById('f-total').value) || 0,
      metodoEnvio: document.getElementById('f-metodo').value.trim(),
      guia: document.getElementById('f-guia').value.trim(),
      observaciones: document.getElementById('f-obs').value.trim(),
      estado: estado
    };

    if (state.editingId){
      var idx = state.shipments.findIndex(function(s){ return s.id === state.editingId; });
      if (idx > -1) state.shipments[idx] = Object.assign({}, state.shipments[idx], data);
    } else {
      data.id = uid();
      data.numero = nextNumero();
      state.shipments.push(data);
    }

    persist();
    closeSheet();
    render();
  });

  function handleDelete(id){
    var item = state.shipments.find(function(s){ return s.id === id; });
    if (!item) return;
    var ok = confirm('¿Eliminar el envío de ' + item.nombre + ' (N° ' + pad3(item.numero) + ')? Esta acción no se puede deshacer.');
    if (!ok) return;
    state.shipments = state.shipments.filter(function(s){ return s.id !== id; });
    persist();
    render();
  }

  // ---------- export / import ----------
  function exportBackup(){
    var blob = new Blob([JSON.stringify(state.shipments, null, 2)], { type:'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var stamp = todayIso();
    a.href = url;
    a.download = 'control-envios-backup-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function importBackup(file){
    var reader = new FileReader();
    reader.onload = function(){
      try {
        var parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed)) throw new Error('Formato inválido');
        var ok = confirm('Se importarán ' + parsed.length + ' envíos. Esto reemplazará los datos actuales. ¿Continuar?');
        if (!ok) return;
        state.shipments = parsed;
        persist();
        render();
        alert('Copia de seguridad importada correctamente.');
      } catch(err){
        alert('No se pudo leer el archivo. Asegúrate de que sea una copia de seguridad válida (.json).');
      }
    };
    reader.readAsText(file);
  }

  // ---------- wiring ----------
  document.getElementById('addBtn').addEventListener('click', function(){ openSheet(null); });
  document.getElementById('cancelBtn').addEventListener('click', closeSheet);
  overlay.addEventListener('click', closeSheet);

  document.getElementById('searchInput').addEventListener('input', function(e){
    state.search = e.target.value;
    renderList();
  });

  var settingsBtn = document.getElementById('settingsBtn');
  var settingsMenu = document.getElementById('settingsMenu');
  settingsBtn.addEventListener('click', function(e){
    e.stopPropagation();
    settingsMenu.classList.toggle('open');
  });
  document.addEventListener('click', function(){ settingsMenu.classList.remove('open'); });

  document.getElementById('exportBtn').addEventListener('click', function(e){
    e.stopPropagation();
    exportBackup();
    settingsMenu.classList.remove('open');
  });
  var importFile = document.getElementById('importFile');
  document.getElementById('importBtn').addEventListener('click', function(e){
    e.stopPropagation();
    importFile.click();
  });
  importFile.addEventListener('change', function(e){
    if (e.target.files && e.target.files[0]) importBackup(e.target.files[0]);
    e.target.value = '';
    settingsMenu.classList.remove('open');
  });

  closeSheet();
  overlay.classList.remove('open');
  sheet.classList.remove('open');
  render();
})();