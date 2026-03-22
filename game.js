// ============================================================
// FIREBASE
// ============================================================
var FB_CFG = {
  apiKey: "AIzaSyAITGbg6pM5d7M8F2kkATVTV4df03MLqw0",
  authDomain: "runner-familia.firebaseapp.com",
  databaseURL: "https://runner-familia-default-rtdb.firebaseio.com",
  projectId: "runner-familia",
  storageBucket: "runner-familia.firebasestorage.app",
  messagingSenderId: "79451579287",
  appId: "1:79451579287:web:eb50559cd037fb9b50dad2"
};
firebase.initializeApp(FB_CFG);
var AUTH    = firebase.auth();
var DB      = firebase.database();
var STORAGE = firebase.storage();

// ============================================================
// CONSTANTS
// ============================================================
var COLS = ['red','yellow','black','blue'];
var CLAB = {red:'Vm', yellow:'Am', black:'Pt', blue:'Az', orange:'Lj'};
var MIN_PTS=30, TURN_T=90, MAX_PL=4, DEAL_N=14;

var AVATARS=['😊','😄','😎','🤩','😁','🥳','😂','🤣','😍','🤗',
             '👻','🦁','🐯','🦊','🐺','🦝','🐸','🐼','🐨','🦄',
             '🦋','🌟','💥','🎯','🎮'];
var POWERS=[
  {id:'none', label:'Sem poder',  css:''},
  {id:'fire', label:'🔥 Fogo',    css:'power-fire'},
  {id:'ice',  label:'❄️ Gelo',    css:'power-ice'},
  {id:'light',label:'⚡ Raio',    css:'power-lightning'},
  {id:'star', label:'⭐ Estrela', css:'power-star'}
];

// ============================================================
// STATE
// ============================================================
var G={
  user:null,myId:null,
  roomId:null,roomCode:null,isHost:false,room:null,
  myTurn:false,staged:[],origTable:null,origHand:null,
  timerInt:null,timerLeft:TURN_T,
  roomOff:null,chatOff:null,reactionOff:null,
  drag:null,touch:null,touchGhost:null,reorderTarget:null,
  localStream:null,peers:{},micOn:true,camOn:true,videoVisible:true,
  myAvatar:'😊',myPower:'none',myPhoto:null,roomPhoto:null,
  selAvatar:'😊',selPower:'none',selPhoto:null,
  editSelAvatar:'😊',editSelPower:'none',editSelPhoto:null
};

// ============================================================
// UTILS
// ============================================================
function gid(id){return document.getElementById(id);}
function uid(){return Math.random().toString(36).substr(2,9)+Date.now().toString(36);}
function genCode(){
  var c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',s='';
  for(var i=0;i<6;i++) s+=c[Math.floor(Math.random()*c.length)];
  return s;
}
function pbg(i){
  return ['linear-gradient(135deg,#e84560,#c03050)',
          'linear-gradient(135deg,#f0c040,#d4a020)',
          'linear-gradient(135deg,#444458,#222230)',
          'linear-gradient(135deg,#3a9cf0,#2070c0)'][i%4];
}
function pinit(n){return n?n[0].toUpperCase():'?';}
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function showScr(id){
  ['authScr','lobScr','waitScr','gameScr'].forEach(function(s){
    var e=gid(s);if(!e)return;
    e.classList.add('hidden');e.style.display='';
  });
  var t=gid(id);if(!t)return;
  t.classList.remove('hidden');
  if(id==='gameScr')t.style.display='flex';
}
function toast(msg,type,dur){
  var c=gid('tcon'),d=document.createElement('div');
  d.className='tst '+(type||'in');
  d.textContent=msg;
  c.appendChild(d);
  setTimeout(function(){if(d.parentNode)d.parentNode.removeChild(d);},dur||3000);
}
function hideLoad(){gid('loadWrap').classList.add('hidden');}

// ============================================================
// TILE COLOR NORMALIZATION
// Maps old 'orange' to 'yellow' for backwards compatibility
// ============================================================
function normColor(color){
  if(color==='orange') return 'yellow';
  return color||'black';
}

// ============================================================
// ARRAY NORMALIZATION — Firebase returns objects, not arrays
// ============================================================
function toArr(v){
  if(!v) return [];
  if(Array.isArray(v)) return v;
  if(typeof v==='object'){
    var keys=Object.keys(v).sort(function(a,b){return parseInt(a)-parseInt(b);});
    return keys.map(function(k){return v[k];}).filter(function(x){return x!=null;});
  }
  return [];
}

// Normalize a single tile — fix color, ensure isJoker is boolean
function normTile(t){
  if(!t) return null;
  return {
    id:       t.id||uid(),
    number:   t.number||0,
    color:    normColor(t.color),
    isJoker:  t.isJoker===true
  };
}

// Normalize entire table from Firebase
function normTable(table){
  var tbl=toArr(table);
  return tbl.map(function(set){
    if(!set) return {tiles:[]};
    var tiles=toArr(set.tiles).map(normTile).filter(function(t){return t!=null;});
    return {tiles:tiles};
  }).filter(function(set){return set.tiles.length>0;});
}

// Normalize a hand array from Firebase
function normHand(hand){
  return toArr(hand).map(normTile).filter(function(t){return t!=null;});
}

// ============================================================
// VALIDATION
// ============================================================
function validSet(tilesRaw){
  var tiles=toArr(tilesRaw).map(normTile).filter(function(t){return t!=null;});
  var n=tiles.length;
  if(n<3) return false;
  var real=[],jkrs=[];
  for(var i=0;i<n;i++){
    if(tiles[i].isJoker) jkrs.push(tiles[i]);
    else real.push(tiles[i]);
  }
  if(real.length===0) return n>=3;
  return isGroup(real,jkrs,n)||isRun(real,jkrs,n);
}

// GRUPO: mesmo número, cores todas diferentes, 3-4 peças
function isGroup(real,jkrs,total){
  if(total<3||total>4) return false;
  var num=real[0].number;
  var cols={};
  for(var i=0;i<real.length;i++){
    if(real[i].number!==num) return false;
    if(cols[real[i].color]) return false;
    cols[real[i].color]=1;
  }
  return true;
}

// SEQUÊNCIA: mesma cor, números consecutivos, jokers preenchem lacunas
function isRun(real,jkrs,total){
  if(total<3) return false;
  var col=real[0].color;
  for(var i=0;i<real.length;i++){
    if(real[i].color!==col) return false;
  }
  var nums=real.map(function(t){return t.number;}).sort(function(a,b){return a-b;});
  var seen={};
  for(var i=0;i<nums.length;i++){
    if(seen[nums[i]]) return false;
    seen[nums[i]]=1;
  }
  var span=nums[nums.length-1]-nums[0]+1;
  if(span>13) return false;
  var gaps=span-real.length;
  if(gaps<0||gaps>jkrs.length) return false;
  if(total!==span) return false;
  return true;
}

function allOk(table){
  for(var i=0;i<table.length;i++){
    if(!validSet(table[i].tiles)) return false;
  }
  return true;
}

// ============================================================
// AVATAR SYSTEM
// ============================================================
function initAvatarSelectors(prefix){
  var sel=gid(prefix+'AvSelector'),pow=gid(prefix+'PowSelector');
  if(!sel||!pow) return;
  sel.innerHTML=AVATARS.map(function(a){
    return '<div class="av-opt" onclick="selectAvatar(\''+prefix+'\',\''+a+'\')">'+a+'</div>';
  }).join('');
  pow.innerHTML=POWERS.map(function(p){
    return '<div class="pow-opt" onclick="selectPower(\''+prefix+'\',\''+p.id+'\')" data-pid="'+p.id+'">'+p.label+'</div>';
  }).join('');
}
function selectAvatar(prefix,av){
  if(prefix===''){G.selAvatar=av;updatePreview('previewAv','',av,G.selPower,null);}
  else{G.editSelAvatar=av;updatePreview('editPreviewAv','edit',av,G.editSelPower,null);}
  var sel=gid(prefix+'AvSelector')||gid('avSelector');
  if(sel) sel.querySelectorAll('.av-opt').forEach(function(e){
    e.classList.remove('sel');if(e.textContent===av)e.classList.add('sel');
  });
}
function selectPower(prefix,pid){
  if(prefix===''){G.selPower=pid;updatePreview('previewAv','',G.selAvatar,pid,G.selPhoto);}
  else{G.editSelPower=pid;updatePreview('editPreviewAv','edit',G.editSelAvatar,pid,G.editSelPhoto);}
  var pow=gid(prefix+'PowSelector')||gid('powSelector');
  if(pow) pow.querySelectorAll('.pow-opt').forEach(function(e){
    e.classList.remove('sel');if(e.dataset.pid===pid)e.classList.add('sel');
  });
}
function updatePreview(elId,prefix,av,powId,photo){
  var el=gid(elId);if(!el) return;
  var pow=POWERS.filter(function(p){return p.id===powId;})[0]||POWERS[0];
  el.className='avatar-body '+(pow.css||'');
  if(photo){el.innerHTML='<img src="'+photo+'" class="avatar-photo" alt="">';}
  else{el.innerHTML=av||'😊';el.style.background='';}
}
function previewPhoto(evt){
  var file=evt.target.files[0];if(!file) return;
  var reader=new FileReader();
  reader.onload=function(e){G.selPhoto=e.target.result;updatePreview('previewAv','',G.selAvatar,G.selPower,G.selPhoto);};
  reader.readAsDataURL(file);
}
function previewEditPhoto(evt){
  var file=evt.target.files[0];if(!file) return;
  var reader=new FileReader();
  reader.onload=function(e){G.editSelPhoto=e.target.result;updatePreview('editPreviewAv','edit',G.editSelAvatar,G.editSelPower,G.editSelPhoto);};
  reader.readAsDataURL(file);
}

// ============================================================
// SOUND
// ============================================================
function beep(freq,dur){
  try{
    var ctx=new(window.AudioContext||window.webkitAudioContext)();
    var o=ctx.createOscillator(),g=ctx.createGain();
    o.connect(g);g.connect(ctx.destination);
    o.frequency.value=freq||440;
    g.gain.setValueAtTime(.25,ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+(dur||0.3));
    o.start(ctx.currentTime);o.stop(ctx.currentTime+(dur||0.3));
  }catch(e){}
}
function playTurn(){beep(880,.12);setTimeout(function(){beep(1100,.12);},140);}
function playPlace(){beep(660,.08);}
function playWin(){beep(523,.1);setTimeout(function(){beep(659,.1);},120);setTimeout(function(){beep(784,.2);},240);}

// ============================================================
// TILES
// ============================================================
function mkTiles(){
  var t=[];
  for(var cp=0;cp<2;cp++){
    for(var ci=0;ci<COLS.length;ci++){
      for(var n=1;n<=13;n++) t.push({id:uid(),number:n,color:COLS[ci],isJoker:false});
    }
  }
  t.push({id:uid(),number:0,color:'gold',isJoker:true});
  t.push({id:uid(),number:0,color:'gold',isJoker:true});
  return t;
}
function shuffle(a){
  var b=a.slice();
  for(var i=b.length-1;i>0;i--){
    var j=Math.floor(Math.random()*(i+1));
    var tmp=b[i];b[i]=b[j];b[j]=tmp;
  }
  return b;
}
function deal(tiles,np){
  var hands=[],pool=tiles.slice();
  for(var p=0;p<np;p++){
    hands.push([]);
    for(var i=0;i<DEAL_N;i++) if(pool.length) hands[p].push(pool.shift());
  }
  return {hands:hands,pool:pool};
}
function tval(t){return t.isJoker?30:t.number;}
function hpts(h){return h.reduce(function(s,t){return s+tval(t);},0);}

// ============================================================
// AUTH
// ============================================================
function swTab(t){
  gid('loginF').classList.toggle('hidden',t!=='login');
  gid('regF').classList.toggle('hidden',t!=='reg');
  gid('tl').classList.toggle('on',t==='login');
  gid('tr').classList.toggle('on',t==='reg');
  if(t==='reg') initAvatarSelectors('');
}
function doLogin(){
  var em=gid('lemail').value.trim(),pw=gid('lpass').value;
  if(!em||!pw){toast('Preencha email e senha','er');return;}
  AUTH.signInWithEmailAndPassword(em,pw).catch(function(e){showAErr(e.code);});
}
function doReg(){
  var nm=gid('rname').value.trim(),em=gid('remail').value.trim(),pw=gid('rpass').value;
  if(!nm||!em||!pw){toast('Preencha todos os campos','er');return;}
  if(pw.length<6){toast('Senha mínimo 6 caracteres','er');return;}
  AUTH.createUserWithEmailAndPassword(em,pw).then(function(c){
    return c.user.updateProfile({displayName:nm}).then(function(){
      DB.ref('users/'+c.user.uid+'/profile').set({name:nm,avatar:G.selAvatar,power:G.selPower,photo:G.selPhoto||null,wins:0});
    });
  }).catch(function(e){showAErr(e.code);});
}
function doAnon(){
  var nm=prompt('Digite seu nome:');
  if(!nm) return;
  AUTH.signInAnonymously().then(function(c){
    return c.user.updateProfile({displayName:nm}).then(function(){
      DB.ref('users/'+c.user.uid+'/profile').set({name:nm,avatar:'😊',power:'none',photo:null,wins:0});
    });
  }).catch(function(e){showAErr(e.code);});
}
function doLogout(){if(G.roomId) leaveRoom();AUTH.signOut();}
function showAErr(code){
  var m={'auth/invalid-email':'Email inválido','auth/user-not-found':'Usuário não encontrado',
         'auth/wrong-password':'Senha incorreta','auth/invalid-credential':'Email ou senha incorretos',
         'auth/email-already-in-use':'Email já cadastrado','auth/weak-password':'Senha muito fraca'};
  var e=gid('aerr');
  e.textContent=m[code]||('Erro: '+code);
  e.classList.add('on');
  setTimeout(function(){e.classList.remove('on');},4000);
}
AUTH.onAuthStateChanged(function(user){
  hideLoad();
  if(user){
    G.user=user;G.myId=user.uid;
    var nm=user.displayName||user.email||'Jogador';
    gid('uname').textContent=nm;
    DB.ref('users/'+user.uid+'/profile').once('value').then(function(snap){
      if(snap.exists()){
        var p=snap.val();
        G.myAvatar=p.avatar||'😊';
        G.myPower=p.power||'none';
        G.myPhoto=p.photo||null;
        updateLobbyAvatar();
      }
    });
    showScr('lobScr');
    loadRooms();
    loadRanking();
    checkRejoin(user.uid);
  } else {
    G.user=null;G.myId=null;
    showScr('authScr');
  }
});
function updateLobbyAvatar(){
  var el=gid('uav');if(!el) return;
  if(G.myPhoto){
    el.innerHTML='<img src="'+G.myPhoto+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="">';
  } else {
    el.textContent=G.myAvatar;el.style.fontSize='1rem';
  }
}
function checkRejoin(uid2){
  DB.ref('users/'+uid2+'/activeRoom').once('value').then(function(snap){
    if(!snap.exists()) return;
    var rid=snap.val();
    DB.ref('rooms/'+rid).once('value').then(function(rs){
      if(!rs.exists()) return;
      var r=rs.val();
      G.roomId=rid;G.roomCode=r.code;G.isHost=(r.hostId===uid2);
      if(r.status==='waiting'){showScr('waitScr');bindWait(rid);}
      else if(r.status==='playing'){showScr('gameScr');bindGame(rid);}
    });
  });
}

// ============================================================
// PROFILE EDIT
// ============================================================
function openProfileEdit(){
  G.editSelAvatar=G.myAvatar;G.editSelPower=G.myPower;G.editSelPhoto=G.myPhoto;
  gid('editName').value=G.user&&G.user.displayName||'';
  initAvatarSelectors('edit');
  updatePreview('editPreviewAv','edit',G.editSelAvatar,G.editSelPower,G.editSelPhoto);
  gid('profileMod').classList.remove('hidden');
}
function closeProfileEdit(){gid('profileMod').classList.add('hidden');}
function saveProfile(){
  var nm=gid('editName').value.trim();
  if(!nm){toast('Digite um nome','er');return;}
  G.myAvatar=G.editSelAvatar;G.myPower=G.editSelPower;G.myPhoto=G.editSelPhoto;
  if(G.user) G.user.updateProfile({displayName:nm});
  DB.ref('users/'+G.myId+'/profile').update({name:nm,avatar:G.myAvatar,power:G.myPower,photo:G.myPhoto||null});
  gid('uname').textContent=nm;
  updateLobbyAvatar();
  closeProfileEdit();
  toast('Perfil salvo!','ok');
}

// ============================================================
// RANKING
// ============================================================
function loadRanking(){
  DB.ref('ranking').orderByChild('wins').limitToLast(10).on('value',function(snap){
    var el=gid('globalRanking');if(!el) return;
    if(!snap.exists()||!snap.val()){
      el.innerHTML='<div style="color:var(--tx3);font-size:.8rem;text-align:center;padding:10px">Nenhuma partida ainda</div>';
      return;
    }
    var items=[];
    snap.forEach(function(c){items.push(c.val());});
    items.sort(function(a,b){return (b.points||0)-(a.points||0)||(b.wins||0)-(a.wins||0);});
    var medals=['🥇','🥈','🥉'];
    el.innerHTML=items.map(function(p,i){
      var avHtml=p.photo?('<img src="'+p.photo+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="">'):(p.avatar||'😊');
      var trophyRow='';
      if(p.gold)   trophyRow+='<span title="Vitórias">🏆'+(p.gold||0)+'</span> ';
      if(p.silver) trophyRow+='<span title="2º lugar">🥈'+(p.silver||0)+'</span> ';
      if(p.bronze) trophyRow+='<span title="3º lugar">🥉'+(p.bronze||0)+'</span>';
      return '<div class="rank-item">'
        +'<div class="rank-pos '+(i<3?'p'+(i+1):'')+'">'+((medals[i])||((i+1)+'º'))+'</div>'
        +'<div class="rank-av" style="background:var(--sur2);font-size:1.1rem">'+avHtml+'</div>'
        +'<div style="flex:1"><div style="font-size:.85rem;font-weight:500">'+esc(p.name||'Jogador')+'</div>'
        +'<div style="font-size:.68rem;color:var(--tx3)">'+trophyRow+'</div></div>'
        +'<div class="rank-wins" style="flex-direction:column;gap:1px"><div>'+(p.points||0)+' pts</div></div></div>';
    }).join('');
  });
}
function updateRanking(winnerId,winnerName,winnerAvatar,winnerPower,winnerPhoto,position){
  if(!winnerId) return;
  // position: 1=gold(3pts), 2=silver(2pts), 3=bronze(1pt), 4=last(0pts)
  var pts=[0,3,2,1,0][position||1]||0;
  var ref=DB.ref('ranking/'+winnerId);
  ref.once('value').then(function(snap){
    var cur=snap.val()||{wins:0,points:0,gold:0,silver:0,bronze:0};
    if(position===1){ cur.wins=(cur.wins||0)+1; cur.gold=(cur.gold||0)+1; }
    if(position===2){ cur.silver=(cur.silver||0)+1; }
    if(position===3){ cur.bronze=(cur.bronze||0)+1; }
    cur.points=(cur.points||0)+pts;
    cur.name=winnerName||'Jogador';
    cur.avatar=winnerAvatar||'😊';
    cur.power=winnerPower||'none';
    cur.photo=winnerPhoto||null;
    ref.set(cur);
  });
}

// ============================================================
// LOBBY
// ============================================================
function setRoomPhoto(evt){
  var file=evt.target.files[0];if(!file) return;
  if(file.size>500000){toast('Foto muito grande! Max 500KB','er');return;}
  var reader=new FileReader();
  reader.onload=function(e){
    G.roomPhoto=e.target.result;
    gid('roomPhotoLabel').textContent='✅ Foto adicionada!';
    var preview=gid('roomPhotoPreview'),img=gid('roomPhotoImg');
    if(preview&&img){img.src=e.target.result;preview.style.display='block';}
  };
  reader.readAsDataURL(file);
}
function doCreate(){
  var nm=gid('rname2').value.trim()||'Sala da Família';
  var pw=(gid('rpass2')&&gid('rpass2').value.trim())||'';
  var code=genCode(),uid2=G.user.uid,name=G.user.displayName||'Jogador';
  var rid=DB.ref('rooms').push().key;
  var pl={};pl[uid2]={id:uid2,name:name,idx:0,isHost:true,connected:true,avatar:G.myAvatar,power:G.myPower,photo:G.myPhoto||null};
  DB.ref('rooms/'+rid).set({id:rid,code:code,name:nm,hostId:uid2,status:'waiting',
    createdAt:firebase.database.ServerValue.TIMESTAMP,players:pl,
    roomPhoto:G.roomPhoto||null,password:pw||null});
  DB.ref('codes/'+code).set(rid);
  DB.ref('users/'+uid2+'/activeRoom').set(rid);
  G.roomId=rid;G.roomCode=code;G.isHost=true;G.roomPhoto=null;
  gid('wcode').textContent=code;
  showScr('waitScr');bindWait(rid);
  toast('Sala criada!'+(pw?' 🔒 com senha':''),'ok');
}
function doJoin(codeOv){
  var code=(codeOv||gid('jcode').value.trim()).toUpperCase();
  if(code.length!==6){toast('Código deve ter 6 letras','er');return;}
  DB.ref('codes/'+code).once('value').then(function(snap){
    if(!snap.exists()){toast('Sala não encontrada','er');return;}
    var rid=snap.val();
    DB.ref('rooms/'+rid).once('value').then(function(rs){
      if(!rs.exists()){toast('Sala não encontrada','er');return;}
      var r=rs.val();
      var pls=Object.keys(r.players||{}).length;
      if(pls>=MAX_PL){toast('Sala cheia','er');return;}
      if(r.status!=='waiting'){toast('Jogo já iniciado','er');return;}
      // Check password if room has one
      if(r.password){
        var entered=prompt('🔒 Esta sala tem senha. Digite a senha:');
        if(!entered||entered.trim()!==r.password){
          toast('Senha incorreta!','er');return;
        }
      }
      var uid2=G.user.uid,name=G.user.displayName||'Jogador';
      var up={};
      up['rooms/'+rid+'/players/'+uid2]={id:uid2,name:name,idx:pls,isHost:false,connected:true,avatar:G.myAvatar,power:G.myPower,photo:G.myPhoto||null};
      up['users/'+uid2+'/activeRoom']=rid;
      DB.ref().update(up);
      G.roomId=rid;G.roomCode=code;G.isHost=false;
      gid('wcode').textContent=code;
      showScr('waitScr');bindWait(rid);
      toast('Entrou na sala!','ok');
    });
  });
}
function leaveRoom(){
  if(!G.roomId) return;
  var uid2=G.user.uid,room=G.room;
  if(room&&room.status==='playing'){
    DB.ref('rooms/'+G.roomId+'/players/'+uid2+'/connected').set(false);
    var players=room.players||{};
    var connected=Object.keys(players).filter(function(pid){
      return pid!==uid2&&players[pid].connected!==false;
    });
    if(connected.length===1){
      var winnerId=connected[0],winnerName=(players[winnerId]&&players[winnerId].name)||'Jogador';
      var wu={};wu['rooms/'+G.roomId+'/status']='finished';wu['rooms/'+G.roomId+'/winnerId']=winnerId;
      DB.ref().update(wu);
      sysmsg('🚪 '+(players[uid2]&&players[uid2].name||'Alguém')+' abandonou! '+winnerName+' venceu!');
      var wp=players[winnerId];
      updateRanking(winnerId,winnerName,wp&&wp.avatar,wp&&wp.power,wp&&wp.photo);
    } else if(connected.length===0){
      DB.ref('rooms/'+G.roomId+'/status').set('finished');
    } else {
      sysmsg('🚪 '+(players[uid2]&&players[uid2].name||'Alguém')+' abandonou!');
      if(room.currentTurn===uid2){
        var ord=toArr(room.turnOrder),ci=ord.indexOf(uid2),ni=(ci+1)%ord.length,attempts=0;
        while(connected.indexOf(ord[ni])<0&&attempts<ord.length){ni=(ni+1)%ord.length;attempts++;}
        if(connected.indexOf(ord[ni])>=0) DB.ref('rooms/'+G.roomId+'/currentTurn').set(ord[ni]);
      }
    }
  }
  DB.ref('rooms/'+G.roomId+'/players/'+uid2).remove();
  DB.ref('users/'+uid2+'/activeRoom').remove();
  G.roomId=null;G.roomCode=null;
}
function loadRooms(){
  DB.ref('rooms').orderByChild('status').equalTo('waiting').on('value',function(snap){
    var el=gid('rlist');
    if(!snap.exists()||!snap.val()){
      el.innerHTML='<div style="color:var(--tx3);font-size:.8rem;padding:12px 0;text-align:center">Nenhuma sala ativa</div>';
      return;
    }
    var rooms=[];
    snap.forEach(function(c){rooms.push(c.val());});
    rooms.sort(function(a,b){return (b.createdAt||0)-(a.createdAt||0);});
    rooms=rooms.slice(0,6);
    var html='';
    for(var i=0;i<rooms.length;i++){
      var rr=rooms[i],pc=Object.keys(rr.players||{}).length;
      html+='<div class="ritem" onclick="doJoin(\''+rr.code+'\')">'
        +'<div><div style="font-weight:500">'+esc(rr.name||'Sala')+(rr.password?' 🔒':'')+'</div>'
        +'<div style="font-family:monospace;font-size:.72rem;color:var(--tx3)">'+esc(rr.code)+'</div></div>'
        +'<div style="color:var(--gld);font-weight:600">'+pc+'/4</div></div>';
    }
    el.innerHTML=html;
  });
}

// ============================================================
// WAITING ROOM
// ============================================================
function bindWait(rid){
  if(G.roomOff){G.roomOff();G.roomOff=null;}
  var ref=DB.ref('rooms/'+rid);
  var handler=ref.on('value',function(snap){
    if(!snap.exists()){toast('Sala encerrada','er');showScr('lobScr');return;}
    var r=snap.val();G.room=r;
    var rp=gid('waitRoomPhoto'),rpi=gid('waitRoomPhotoImg');
    if(rp&&rpi){if(r.roomPhoto){rpi.src=r.roomPhoto;rp.style.display='block';}else{rp.style.display='none';}}
    var pls=[];
    if(r.players) Object.keys(r.players).forEach(function(k){pls.push(r.players[k]);});
    pls.sort(function(a,b){return a.idx-b.idx;});
    G.isHost=(r.hostId===G.user.uid);
    // Show code only to host by default, hidden for others
    var wcodeEl=gid('wcode'),wtogEl=gid('wtoggle');
    if(wcodeEl&&G.roomCode){
      if(G.isHost){
        wcodeEl.textContent=G.roomCode;
        wcodeEl.dataset.hidden='0';
        if(wtogEl) wtogEl.textContent='👁';
      } else {
        wcodeEl.textContent='••••••';
        wcodeEl.dataset.hidden='1';
        if(wtogEl) wtogEl.style.display='none';
      }
    }
    renderWaitPlayers(pls);
    var dwb=gid('deleteWaitBtn');if(dwb) dwb.style.display=G.isHost?'block':'none';
    var sb=gid('startBtn'),can=G.isHost&&pls.length>=2;
    sb.disabled=!can;sb.style.opacity=can?'1':'.4';
    gid('wstatus').textContent=G.isHost
      ?(pls.length<2?'Aguardando... ('+pls.length+'/4)':'Pronto! ('+pls.length+'/4)')
      :'Aguardando o host iniciar... ('+pls.length+'/4)';
    if(r.status==='playing'){ref.off('value',handler);showScr('gameScr');bindGame(rid);}
  });
  G.roomOff=function(){ref.off('value',handler);};
}
function renderWaitPlayers(pls){
  var html='';
  for(var i=0;i<MAX_PL;i++){
    var p=pls[i];
    if(p){
      var isme=(p.id===G.user.uid);
      var avHtml=p.photo?('<img src="'+p.photo+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="">'):(p.avatar||'😊');
      html+='<div class="pslot filled"><div class="av av'+i+'" style="font-size:1.1rem">'+avHtml+'</div>'
        +'<div><div style="font-size:.85rem;font-weight:500">'+esc(p.name)+(p.isHost?' 👑':'')+'</div>'
        +(isme?'<div style="font-size:.66rem;color:var(--gld)">Você</div>':'')+'</div></div>';
    } else {
      html+='<div class="pslot"><div class="av av-e">?</div><div style="font-size:.82rem;color:var(--tx3)">Aguardando...</div></div>';
    }
  }
  gid('wplayers').innerHTML=html;
}
function cpCode(){
  var el=gid('wcode');
  // Only copy if code is visible
  if(el&&el.dataset.hidden==='1'){ toast('Mostre o código primeiro 🙈','er'); return; }
  navigator.clipboard.writeText(G.roomCode||'').then(function(){toast('Código copiado!','ok');});
}
function toggleCode(){
  var el=gid('wcode'),tog=gid('wtoggle');
  if(!el||!G.roomCode) return;
  if(el.dataset.hidden==='1'){
    el.textContent=G.roomCode;
    el.dataset.hidden='0';
    if(tog) tog.textContent='👁';
  } else {
    el.textContent='••••••';
    el.dataset.hidden='1';
    if(tog) tog.textContent='🙈';
  }
}
function cpLink(){
  var url=location.origin+location.pathname+'?room='+G.roomCode;
  navigator.clipboard.writeText(url).then(function(){toast('Link copiado!','ok');});
}
function showCode(){
  // Host can reveal code verbally
  if(G.isHost) toast('Código: '+G.roomCode,'ok',6000);
  else toast('Só o host pode ver o código','er');
}
function doStart(){
  if(!G.isHost) return;
  DB.ref('rooms/'+G.roomId).once('value').then(function(snap){
    var r=snap.val();
    var pls=[];
    if(r.players) Object.keys(r.players).forEach(function(k){pls.push(r.players[k]);});
    pls.sort(function(a,b){return a.idx-b.idx;});
    if(pls.length<2){toast('Precisa de 2+ jogadores','er');return;}
    var tiles=shuffle(mkTiles()),dealt=deal(tiles,pls.length);
    var hands={},pinfo={};
    pls.forEach(function(p,i){
      hands[p.id]=dealt.hands[i];
      pinfo[p.id]={id:p.id,name:p.name,idx:i,isHost:!!p.isHost,hasFirst:false,points:0,connected:true,avatar:p.avatar||'😊',power:p.power||'none',photo:p.photo||null};
    });
    DB.ref('rooms/'+G.roomId).update({status:'playing',
      startedAt:firebase.database.ServerValue.TIMESTAMP,
      currentTurn:pls[0].id,turnOrder:pls.map(function(p){return p.id;}),
      turnNum:0,table:[],pool:dealt.pool,players:pinfo,hands:hands,history:{}});
  });
}
function doLeaveWait(){leaveRoom();showScr('lobScr');}

// ============================================================
// GAME BINDING
// ============================================================
function bindGame(rid){
  G.roomId=rid;
  if(G.roomOff){G.roomOff();G.roomOff=null;}
  var prevTurn=null;
  var ref=DB.ref('rooms/'+rid);
  var handler=ref.on('value',function(snap){
    if(!snap.exists()) return;
    var r=snap.val();
    var tc=(r.currentTurn!==prevTurn);
    prevTurn=r.currentTurn;
    G.room=r;
    if(tc) onTurnChange(r);
    renderGame(r);
    if(r.status==='finished') showWin(r);
  });
  G.roomOff=function(){ref.off('value',handler);};
  if(G.chatOff){G.chatOff();G.chatOff=null;}
  var cref=DB.ref('rooms/'+rid+'/chat');
  var ch=cref.on('value',function(snap){
    var el=gid('schat');
    if(!snap.exists()||!snap.val()){el.innerHTML='';return;}
    var msgs=[];
    snap.forEach(function(c){msgs.push(c.val());});
    msgs.sort(function(a,b){return a.ts-b.ts;});
    var colors=['var(--tr)','var(--tb)','#f0c040','var(--grn)'];
    el.innerHTML=msgs.map(function(m){
      if(m.sys) return '<div class="cmsg sys">'+esc(m.text)+'</div>';
      var body=m.img?('<img src="'+m.img+'" style="max-width:100%;border-radius:6px;margin-top:3px;display:block" alt="foto">'):esc(m.text);
      return '<div class="cmsg"><div class="cn" style="color:'+colors[(m.pidx||0)%4]+'">'+esc(m.name)+'</div>'+body+'</div>';
    }).join('');
    el.scrollTop=el.scrollHeight;
  });
  G.chatOff=function(){cref.off('value',ch);};
  if(G.reactionOff){G.reactionOff();G.reactionOff=null;}
  var rref=DB.ref('rooms/'+rid+'/reactions');
  var rh=rref.on('child_added',function(snap){
    var d=snap.val();if(!d) return;
    showEmojiFloat(d.emoji,d.x,d.y);
    if(d.taunt) showTauntMsg(d.taunt,d.name);
  });
  G.reactionOff=function(){rref.off('child_added',rh);};
  DB.ref('rooms/'+rid+'/players/'+G.myId+'/connected').set(true);
  DB.ref('rooms/'+rid+'/players/'+G.myId+'/connected').onDisconnect().set(false);
}

// ============================================================
// TURN CHANGE
// ============================================================
function onTurnChange(r){
  // Reset celebration tracker on new game
  if(r.turnNum===0) G_celebrated={};
  G.myTurn=(r.currentTurn===G.myId);
  G.staged=[];
  if(G.myTurn){
    G.origTable=normTable(r.table);
    G.origHand=normHand(r.hands&&r.hands[G.myId]);
    startTimer();playTurn();toast('Sua vez!','ok');
  } else {
    stopTimer();
  }
  updBtns();
}

// ============================================================
// RENDER
// ============================================================
function renderGame(r){
  renderTop(r);renderTable(r);renderHand(r);
  renderOpps(r);renderSide(r);renderHist(r);
  var sb=gid('sackCount');
  if(sb) sb.textContent=toArr(r.pool).length;
}
function renderTop(r){
  var isme=r.currentTurn===G.myId;
  var curP=r.players&&r.players[r.currentTurn];
  gid('tname').textContent=isme?'Você':(curP?curP.name:'—');
  gid('tdot').classList.toggle('on',isme);
  gid('ytbadge').classList.toggle('hidden',!G.myTurn);
}
function renderTable(r){
  var table=normTable(r.table);
  var gt=gid('gtable');
  var wraps=gt.querySelectorAll('.swrap');
  for(var i=0;i<wraps.length;i++) wraps[i].parentNode.removeChild(wraps[i]);
  gid('thint').style.display=table.length?'none':'flex';
  for(var si=0;si<table.length;si++){
    var set=table[si],ok=validSet(set.tiles);
    var wrap=document.createElement('div');
    wrap.className='swrap';
    wrap.style.cssText='display:inline-flex;vertical-align:top;';
    var se=document.createElement('div');
    se.className='tset '+(ok?'ok':'bad');
    se.dataset.si=si;
    (function(ssi){
      se.ondragover=function(e){e.preventDefault();se.classList.add('dov');};
      se.ondrop=function(e){onDropSet(e,ssi);};
      se.ondragleave=function(){se.classList.remove('dov');};
    })(si);
    var tiles=set.tiles;
    for(var ti=0;ti<tiles.length;ti++) se.appendChild(mkTileEl(tiles[ti],'table',si,ti));
    wrap.appendChild(se);
    gt.insertBefore(wrap,gt.lastElementChild);
  }
}
function mkTileEl(tile,src,si,ti){
  var d=document.createElement('div');
  // Maps color to CSS class — supports both old 'orange' and new 'yellow'
  var cm={red:'cr',yellow:'cy',orange:'cy',black:'ck',blue:'cb'};
  d.className='tile '+(tile.isJoker?'jkr':(cm[tile.color]||'ck'));
  d.dataset.tid=tile.id;d.dataset.src=src;
  d.dataset.si=(si!=null)?si:'';d.dataset.ti=(ti!=null)?ti:'';
  d.draggable=true;
  d.ondragstart=function(e){dStart(e,tile,src,si,ti);};
  d.ondragend=function(){dEnd();};
  if(src==='player'){
    d.ondragover=function(e){e.preventDefault();G.reorderTarget=ti;d.style.outline='2px solid var(--gld)';};
    d.ondragleave=function(){d.style.outline='';};
  }
  d.addEventListener('touchstart',function(e){tStart(e,tile,src,si,ti);},{passive:false});
  d.addEventListener('touchmove',function(e){tMove(e);},{passive:false});
  d.addEventListener('touchend',function(e){tEnd(e);},{passive:false});
  if(tile.isJoker){
    d.innerHTML='<div class="tnum" style="font-size:1.2rem">★</div><div class="tsui">JOKER</div>';
  } else {
    d.innerHTML='<div class="tcor">'+tile.number+'</div>'
      +'<div class="tnum">'+tile.number+'</div>'
      +'<div class="tsui">'+(CLAB[tile.color]||'')+'</div>';
  }
  return d;
}
function renderHand(r){
  var me=r.players&&r.players[G.myId];
  var row=gid('mytiles');
  row.innerHTML='';
  // If player finished, show all other players hands
  if(me&&me.finished){
    var pls=[];
    if(r.players) Object.keys(r.players).forEach(function(k){
      if(k!==G.myId) pls.push(r.players[k]);
    });
    pls.sort(function(a,b){return a.idx-b.idx;});
    pls.forEach(function(p){
      if(p.finished) return; // skip others who also finished
      var hand=normHand(r.hands&&r.hands[p.id]);
      if(!hand.length) return;
      var lbl=document.createElement('div');
      lbl.style.cssText='font-size:.65rem;color:var(--tx3);font-weight:600;text-transform:uppercase;'
        +'letter-spacing:.5px;padding:2px 0 4px;width:100%;flex-basis:100%';
      lbl.textContent='👁 Mão de '+p.name+' ('+hand.length+' peças)';
      row.appendChild(lbl);
      hand.forEach(function(t,i){ row.appendChild(mkTileEl(t,'watch',null,i)); });
      var sep=document.createElement('div');
      sep.style.cssText='width:100%;height:1px;background:var(--bdr);flex-basis:100%;margin:4px 0';
      row.appendChild(sep);
    });
    gid('mycnt').textContent='👁';
    gid('fmbadge').classList.add('hidden');
    return;
  }
  var hand=normHand(r.hands&&r.hands[G.myId]);
  for(var i=0;i<hand.length;i++) row.appendChild(mkTileEl(hand[i],'player',null,i));
  gid('mycnt').textContent=hand.length;
  gid('fmbadge').classList.toggle('hidden',!!(me&&me.hasFirst));
}
function renderOpps(r){
  var row=gid('opprow');
  var sack=row.querySelector('.sackbadge');
  row.innerHTML='';
  if(sack) row.appendChild(sack);
  var pls=[];
  if(r.players) Object.keys(r.players).forEach(function(k){pls.push(r.players[k]);});
  pls.sort(function(a,b){return a.idx-b.idx;});
  pls.filter(function(p){return p.id!==G.myId;}).forEach(function(p){
    var isTurn=(r.currentTurn===p.id);
    var hand=normHand(r.hands&&r.hands[p.id]);
    var d=document.createElement('div');
    d.className='oppmini'+(isTurn?' ct':'');
    var avHtml=p.photo?('<img src="'+p.photo+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="">'):(p.avatar||'😊');
    d.innerHTML='<div class="oav" style="font-size:.9rem;background:var(--sur2)">'+avHtml+'</div>'
      +'<div><div style="font-size:.75rem;font-weight:500">'+esc(p.name)+(isTurn?' ⏱':'')+'</div>'
      +'<div style="font-size:.68rem;color:var(--tx3)">'+hand.length+' peças</div></div>';
    row.insertBefore(d,row.lastElementChild);
  });
}
function renderSide(r){
  var el=gid('splayers');if(!el) return;
  var pls=[];
  if(r.players) Object.keys(r.players).forEach(function(k){pls.push(r.players[k]);});
  pls.sort(function(a,b){return a.idx-b.idx;});
  el.innerHTML=pls.map(function(p){
    var isTurn=(r.currentTurn===p.id);
    var hand=normHand(r.hands&&r.hands[p.id]);
    var avHtml=p.photo?('<img src="'+p.photo+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="">'):(p.avatar||'😊');
    return '<div class="pp'+(isTurn?' ct':'')+'"><div class="pav" style="font-size:.9rem;background:var(--sur2)">'+avHtml+'</div>'
      +'<div style="flex:1;min-width:0"><div style="font-size:.78rem;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'
      +esc(p.name)+(p.id===G.myId?' (você)':'')+'</div>'
      +'<div style="font-size:.68rem;color:var(--tx3)">'+hand.length+' peças</div></div>'
      +(isTurn?'<div style="color:var(--gld);font-size:.7rem">▶</div>':'')+'</div>';
  }).join('');
}
function renderHist(r){
  var el=gid('shist');if(!el) return;
  var hist=[];
  if(r.history) Object.keys(r.history).forEach(function(k){hist.push(r.history[k]);});
  if(!hist.length){el.innerHTML='<div style="color:var(--tx3);font-size:.7rem">Sem histórico</div>';return;}
  hist.sort(function(a,b){return b.ts-a.ts;});
  el.innerHTML=hist.slice(0,20).map(function(h){
    return '<div style="font-size:.7rem;padding:3px 0;border-bottom:1px solid var(--bdr);color:var(--tx3)">'
      +'<span style="color:var(--tx2);font-weight:500">'+esc(h.pn)+'</span>: '+esc(h.ac)+'</div>';
  }).join('');
}
function updBtns(){
  var on=G.myTurn,st=G.staged.length>0;
  var bd=gid('bdraw'),bu=gid('bundo'),be=gid('bend');
  bd.disabled=!on||st;bd.style.opacity=(!on||st)?'.4':'1';
  be.disabled=!on;be.style.opacity=!on?'.4':'1';
  bu.disabled=!on||!st;bu.style.opacity=(!on||!st)?'.4':'1';
}

// ============================================================
// DRAG & DROP
// ============================================================
function dStart(e,tile,src,si,ti){
  if(src==='table'&&!G.myTurn) return;
  G.drag={tile:tile,src:src,si:si,ti:ti};
  e.currentTarget.classList.add('drag');
  e.dataTransfer.effectAllowed='move';
  e.dataTransfer.setData('text/plain',tile.id);
}
function dEnd(){
  document.querySelectorAll('.drag').forEach(function(e){e.classList.remove('drag');});
  document.querySelectorAll('.dov').forEach(function(e){e.classList.remove('dov');});
  G.drag=null;
}
function onDropNew(e){
  e.preventDefault();
  gid('newzone').classList.remove('dov');
  if(!G.drag||!G.myTurn) return;
  mvToNew(G.drag.tile,G.drag.src,G.drag.si);
}
function onDropSet(e,si){
  e.preventDefault();
  document.querySelectorAll('.dov').forEach(function(el){el.classList.remove('dov');});
  if(!G.drag||!G.myTurn) return;
  mvToSet(G.drag.tile,G.drag.src,G.drag.si,si);
}
function onDropHand(e){
  e.preventDefault();
  if(!G.drag) return;
  if(G.drag.src==='table'&&G.myTurn) mvToHand(G.drag.tile,G.drag.si);
  else if(G.drag.src==='player') reorderHand(G.drag.tile);
}

// ============================================================
// TOUCH
// ============================================================
function tStart(e,tile,src,si,ti){
  if(src==='table'&&!G.myTurn) return;
  e.preventDefault();
  var t=e.touches[0];
  G.touch={tile:tile,src:src,si:si,ti:ti,moved:false};
  var orig=e.currentTarget;
  var ghost=orig.cloneNode(true);
  ghost.className=orig.className+' ghost';
  ghost.style.cssText='position:fixed;left:'+(t.clientX-22)+'px;top:'+(t.clientY-29)+'px;z-index:9999;pointer-events:none;';
  document.body.appendChild(ghost);
  G.touchGhost=ghost;
  orig.classList.add('drag');
}
function tMove(e){
  if(!G.touch||!G.touchGhost) return;
  e.preventDefault();
  var t=e.touches[0];
  G.touchGhost.style.left=(t.clientX-22)+'px';
  G.touchGhost.style.top=(t.clientY-29)+'px';
  G.touch.moved=true;
}
function tEnd(e){
  if(!G.touch) return;
  var t=e.changedTouches[0];
  document.querySelectorAll('.drag').forEach(function(el){el.classList.remove('drag');});
  if(G.touchGhost){G.touchGhost.parentNode&&G.touchGhost.parentNode.removeChild(G.touchGhost);G.touchGhost=null;}
  if(!G.touch.moved){G.touch=null;return;}
  var target=document.elementFromPoint(t.clientX,t.clientY);
  var td=G.touch;G.touch=null;
  if(!target) return;
  var nz=target.closest&&target.closest('#newzone');
  var se=target.closest&&target.closest('.tset');
  var hr=target.closest&&target.closest('#mytiles');
  if(nz&&G.myTurn) mvToNew(td.tile,td.src,td.si);
  else if(se&&G.myTurn){var ssi=parseInt(se.dataset.si);if(!isNaN(ssi)) mvToSet(td.tile,td.src,td.si,ssi);}
  else if(hr){
    if(td.src==='table'&&G.myTurn) mvToHand(td.tile,td.si);
    else if(td.src==='player'){
      var tileUnder=target.closest&&target.closest('.tile');
      if(tileUnder&&tileUnder.dataset.src==='player') G.reorderTarget=parseInt(tileUnder.dataset.ti);
      reorderHand(td.tile);
    }
  }
}

// ============================================================
// MOVE LOGIC
// ============================================================
function mvToNew(tile,src,fromSi){
  if(!G.myTurn) return;
  var r=G.room;
  var table=normTable(r.table);
  var hand=normHand(r.hands&&r.hands[G.myId]);
  var cleanTile=normTile(tile);
  if(src==='player'){
    var idx=idxOf(hand,cleanTile.id);if(idx<0) return;
    hand.splice(idx,1);
  } else {
    var fi=parseInt(fromSi);if(isNaN(fi)||!table[fi]) return;
    var idx2=idxOf(table[fi].tiles,cleanTile.id);if(idx2<0) return;
    table[fi].tiles.splice(idx2,1);
    if(!table[fi].tiles.length) table.splice(fi,1);
  }
  table.push({tiles:[cleanTile]});
  G.staged.push({id:cleanTile.id,from:src});
  playPlace();
  applyMv(table,hand);
  // Hint: remind user to join tiles into same group
  toast('Arraste mais peças para dentro do grupo! ','in',2000);
}
function mvToSet(tile,src,fromSi,toSi){
  if(!G.myTurn) return;
  var r=G.room;
  var table=normTable(r.table);
  var hand=normHand(r.hands&&r.hands[G.myId]);
  var cleanTile=normTile(tile);
  if(src==='player'){
    var idx=idxOf(hand,cleanTile.id);if(idx<0) return;
    hand.splice(idx,1);
  } else {
    var fi=parseInt(fromSi);if(isNaN(fi)||!table[fi]) return;
    var idx2=idxOf(table[fi].tiles,cleanTile.id);if(idx2<0) return;
    table[fi].tiles.splice(idx2,1);
    if(!table[fi].tiles.length){table.splice(fi,1);if(fi<toSi) toSi--;}
  }
  var tsi=parseInt(toSi);if(isNaN(tsi)||!table[tsi]) return;
  table[tsi].tiles.push(cleanTile);
  G.staged.push({id:cleanTile.id,from:src});
  playPlace();
  applyMv(table,hand);
}
function mvToHand(tile,fromSi){
  var cleanTile=normTile(tile);
  var was=G.staged.filter(function(s){return s.id===cleanTile.id&&s.from==='player';}).length>0;
  if(!was){toast('Só pode devolver peças jogadas neste turno','er');return;}
  var r=G.room;
  var table=normTable(r.table);
  var hand=normHand(r.hands&&r.hands[G.myId]);
  var fi=parseInt(fromSi);if(isNaN(fi)||!table[fi]) return;
  var idx=idxOf(table[fi].tiles,cleanTile.id);if(idx<0) return;
  var rem=table[fi].tiles.splice(idx,1)[0];
  if(!table[fi].tiles.length) table.splice(fi,1);
  hand.push(rem);
  G.staged=G.staged.filter(function(s){return s.id!==cleanTile.id;});
  applyMv(table,hand);
}
function reorderHand(tile){
  var r=G.room;if(!r) return;
  var hand=normHand(r.hands&&r.hands[G.myId]);
  var fromIdx=idxOf(hand,tile.id);if(fromIdx<0) return;
  var dropTarget=G.reorderTarget;
  if(dropTarget!==null&&dropTarget!==undefined&&dropTarget!==fromIdx){
    var tmp=hand[fromIdx];hand[fromIdx]=hand[dropTarget];hand[dropTarget]=tmp;
  } else {
    var t2=hand.splice(fromIdx,1)[0];hand.push(t2);
  }
  G.reorderTarget=null;
  DB.ref('rooms/'+G.roomId+'/hands/'+G.myId).set(hand);
}
function idxOf(arr,id){
  for(var i=0;i<arr.length;i++) if(arr[i]&&arr[i].id===id) return i;
  return -1;
}
function applyMv(table,hand){
  var cleanTable=table.map(function(set){return {tiles:set.tiles.slice()};});
  var up={};
  up['rooms/'+G.roomId+'/table']=cleanTable;
  up['rooms/'+G.roomId+'/hands/'+G.myId]=hand.slice();
  DB.ref().update(up);
  // Update G.room locally RIGHT NOW so Finalizar sees current state
  if(G.room){
    G.room.table=cleanTable;
    if(!G.room.hands) G.room.hands={};
    G.room.hands[G.myId]=hand.slice();
  }
  updBtns();
}

// ============================================================
// ACTIONS
// ============================================================
function actDraw(auto){
  if(!G.myTurn&&!auto) return;
  if(G.staged.length&&!auto){toast('Desfaça jogadas antes de comprar','er');return;}
  if(auto&&G.staged.length) actUndo();
  DB.ref('rooms/'+G.roomId).transaction(function(r){
    if(!r) return;
    if(r.currentTurn!==G.myId) return;
    var pool=toArr(r.pool);
    if(!pool.length) return;
    var tile=pool.shift();
    if(!r.hands) r.hands={};
    var hand=toArr(r.hands[G.myId]);
    hand.push(tile);
    r.pool=pool;r.hands[G.myId]=hand;
    return r;
  }).then(function(result){
    if(result.committed) advTurn('Comprou uma peça');
    else toast('Saco vazio!','er');
  });
  toast('Peça comprada','in');
}
function actUndo(){
  if(!G.myTurn) return;
  if(!G.origTable) return;
  var cleanTable=(G.origTable||[]).map(function(s){return {tiles:(s.tiles||[]).slice()};});
  var cleanHand=(G.origHand||[]).slice();
  var up={};
  up['rooms/'+G.roomId+'/table']=cleanTable;
  up['rooms/'+G.roomId+'/hands/'+G.myId]=cleanHand;
  DB.ref().update(up);
  G.staged=[];
  toast('Jogada desfeita','in');
  updBtns();
}
function actEnd(){
  if(!G.myTurn) return;
  if(!G.staged.length){toast('Jogue peças ou use Comprar','er');return;}
  var r=G.room;
  var table=normTable(r.table);
  var hand=normHand(r.hands&&r.hands[G.myId]);
  var me=r.players&&r.players[G.myId];
  if(!allOk(table)){toast('Há grupos inválidos na mesa!','er');return;}
  for(var i=0;i<table.length;i++){
    if(!table[i].tiles||table[i].tiles.length<3){toast('Grupos precisam de 3+ peças','er');return;}
  }
  if(!(me&&me.hasFirst)){
    var origIds={};
    var origH=G.origHand||[];
    for(var i=0;i<origH.length;i++) if(origH[i]) origIds[origH[i].id]=1;
    var pts=0;
    for(var i=0;i<table.length;i++){
      var setTiles=table[i].tiles;
      for(var j=0;j<setTiles.length;j++){
        if(setTiles[j]&&origIds[setTiles[j].id]) pts+=tval(setTiles[j]);
      }
    }
    if(pts<MIN_PTS){
      toast('Primeira jogada: precisa '+MIN_PTS+'+ pts. Você jogou '+pts+' pts.','er');
      actUndo();return;
    }
    DB.ref('rooms/'+G.roomId+'/players/'+G.myId+'/hasFirst').set(true);
  }
  if(!hand||!hand.length){
    // Add to finish order
    var finishOrder=toArr(G.room.finishOrder);
    finishOrder.push(G.myId);
    var activePlayers=Object.keys(G.room.players||{}).filter(function(pid){
      return G.room.players[pid].connected!==false;
    });
    var allDone=(finishOrder.length>=activePlayers.length-1);
    var wu={};
    wu['rooms/'+G.roomId+'/finishOrder']=finishOrder;
    wu['rooms/'+G.roomId+'/players/'+G.myId+'/finished']=true;
    wu['rooms/'+G.roomId+'/players/'+G.myId+'/position']=finishOrder.length;
    if(allDone){
      wu['rooms/'+G.roomId+'/status']='finished';
      wu['rooms/'+G.roomId+'/winnerId']=finishOrder[0];
    }
    DB.ref().update(wu);
    sysmsg((me&&me.name||'Alguém')+' terminou em '+finishOrder.length+'º lugar! 🏆');
    if(!allDone){
      // Player finished but game continues - skip their turn
      advTurn('Terminou o jogo!');
    }
  } else {
    advTurn('Jogou '+G.staged.length+' peça(s)');
  }
  G.staged=[];
  stopTimer();
}
function advTurn(ac){
  var r=G.room;if(!r) return;
  var ord=toArr(r.turnOrder);
  var ci=ord.indexOf(r.currentTurn),ni=(ci+1)%ord.length,attempts=0;
  while(attempts<ord.length){
    var pid=ord[ni],p=r.players&&r.players[pid];
    if(p&&p.connected!==false&&!p.finished) break;
    ni=(ni+1)%ord.length;attempts++;
  }
  var next=ord[ni];
  var hk=DB.ref('rooms/'+G.roomId+'/history').push().key;
  var me=r.players&&r.players[G.myId];
  var up={};
  up['rooms/'+G.roomId+'/currentTurn']=next;
  up['rooms/'+G.roomId+'/turnNum']=(r.turnNum||0)+1;
  up['rooms/'+G.roomId+'/history/'+hk]={pn:(me&&me.name)||'?',ac:ac,ts:Date.now()};
  DB.ref().update(up);
  G.myTurn=false;stopTimer();updBtns();
}

// ============================================================
// TIMER
// ============================================================
function startTimer(){
  stopTimer();G.timerLeft=TURN_T;updTimer();
  G.timerInt=setInterval(function(){
    G.timerLeft--;updTimer();
    if(G.timerLeft<=0){stopTimer();toast('Tempo esgotado!','er');actDraw(true);}
  },1000);
}
function stopTimer(){
  if(G.timerInt){clearInterval(G.timerInt);G.timerInt=null;}
  var t=gid('tnum');if(t){t.textContent='';t.classList.remove('urg');}
}
function updTimer(){
  var t=gid('tnum');if(!t) return;
  t.textContent=G.timerLeft>0?G.timerLeft+'s':'';
  t.classList.toggle('urg',G.timerLeft<=15);
}

// ============================================================
// CHAT
// ============================================================
function sendChat(){
  var inp=gid('cinp'),txt=(inp.value||'').trim();
  if(!txt||!G.roomId) return;
  inp.value='';
  var me=G.room&&G.room.players&&G.room.players[G.myId];
  DB.ref('rooms/'+G.roomId+'/chat').push({name:(me&&me.name)||'Jogador',text:txt,pidx:(me&&me.idx)||0,ts:Date.now()});
}
function sendChatPhoto(evt){
  var file=evt.target.files[0];if(!file||!G.roomId) return;
  // Resize image to max 400px width before sending
  var reader=new FileReader();
  reader.onload=function(e){
    var img=new Image();
    img.onload=function(){
      var maxW=400,maxH=400;
      var w=img.width,h=img.height;
      if(w>maxW){h=Math.round(h*maxW/w);w=maxW;}
      if(h>maxH){w=Math.round(w*maxH/h);h=maxH;}
      var canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;
      var ctx=canvas.getContext('2d');
      ctx.drawImage(img,0,0,w,h);
      var resized=canvas.toDataURL('image/jpeg',0.7);
      var me=G.room&&G.room.players&&G.room.players[G.myId];
      DB.ref('rooms/'+G.roomId+'/chat').push({
        name:(me&&me.name)||'Jogador',text:'',img:resized,
        pidx:(me&&me.idx)||0,ts:Date.now()
      });
    };
    img.src=e.target.result;
  };
  reader.readAsDataURL(file);
  evt.target.value='';
}
function sysmsg(txt){
  if(!G.roomId) return;
  DB.ref('rooms/'+G.roomId+'/chat').push({text:txt,sys:true,ts:Date.now()});
}

// ============================================================
// EMOJI & TAUNT
// ============================================================
function toggleEmoji(){var eb=gid('emojiBar');eb.classList.toggle('hidden');gid('tauntBar').classList.add('hidden');}
function toggleTaunts(){var tb=gid('tauntBar');tb.classList.toggle('hidden');gid('emojiBar').classList.add('hidden');}
function sendEmoji(emoji){
  if(!G.roomId) return;
  var x=15+Math.random()*70,y=15+Math.random()*70;
  DB.ref('rooms/'+G.roomId+'/reactions').push({emoji:emoji,x:x,y:y,ts:Date.now()});
  setTimeout(function(){DB.ref('rooms/'+G.roomId+'/reactions').orderByChild('ts').endAt(Date.now()-6000).once('value',function(snap){if(snap.exists()) snap.ref.remove();});},6000);
}
function sendTaunt(msg){
  if(!G.roomId) return;
  var me=G.room&&G.room.players&&G.room.players[G.myId];
  DB.ref('rooms/'+G.roomId+'/reactions').push({emoji:'💬',taunt:msg,name:(me&&me.name)||'Alguém',x:50,y:50,ts:Date.now()});
  gid('tauntBar').classList.add('hidden');
}
function showEmojiFloat(emoji,xpct,ypct){
  var d=document.createElement('div');
  d.className='efloat';d.textContent=emoji;
  d.style.left=(xpct||50)+'%';d.style.top=(ypct||50)+'%';
  document.body.appendChild(d);
  setTimeout(function(){if(d.parentNode) d.parentNode.removeChild(d);},2500);
}
function showTauntMsg(msg,name){
  var d=document.createElement('div');
  d.className='tauntmsg';
  d.textContent=(name?name+': ':'')+msg;
  document.body.appendChild(d);
  setTimeout(function(){if(d.parentNode) d.parentNode.removeChild(d);},3000);
}

// ============================================================
// CONFETTI
// ============================================================
function launchConfetti(){
  var colors=['#f0c040','#e84560','#3a9cf0','#f0c040','#30c080','#fff','#a040f0'];
  for(var i=0;i<90;i++){
    (function(){
      var d=document.createElement('div');
      d.className='confetti';
      d.style.left=Math.random()*100+'vw';
      d.style.background=colors[Math.floor(Math.random()*colors.length)];
      d.style.width=(5+Math.random()*8)+'px';
      d.style.height=(5+Math.random()*8)+'px';
      d.style.animationDuration=(1.5+Math.random()*2.5)+'s';
      d.style.animationDelay=(Math.random()*1.5)+'s';
      document.body.appendChild(d);
      setTimeout(function(){if(d.parentNode) d.parentNode.removeChild(d);},4500);
    })();
  }
}

// ============================================================
// HINT
// ============================================================
function toggleHint(){
  var h=gid('hintPanel');
  h.style.display=(h.style.display==='block')?'none':'block';
}

// ============================================================
// WEBRTC
// ============================================================
var ICE={iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}]};
function startVideo(){
  if(G.localStream){toast('Câmera já ativa!','in');return;}
  navigator.mediaDevices.getUserMedia({
    video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},
    audio:{
      echoCancellation:true,
      noiseSuppression:true,
      autoGainControl:true,
      suppressLocalAudioPlayback:true,
      googEchoCancellation:true,
      googAutoGainControl:true,
      googNoiseSuppression:true,
      googHighpassFilter:true
    }
  }).then(function(stream){
    G.localStream=stream;G.micOn=true;G.camOn=true;
    addVBox(G.myId,stream,true);
    gid('videoControls').classList.remove('hidden');
    toast('Câmera ligada! 📹','ok');
    if(G.roomId){DB.ref('rooms/'+G.roomId+'/videoSignal/'+G.myId+'/ready').set(true);watchSignals();}
  }).catch(function(){toast('Não foi possível acessar câmera/microfone','er');});
}
function addVBox(pid,stream,isMe){
  var wrap=gid('videoWrap');
  var ex=document.getElementById('vbox-'+pid);if(ex) ex.parentNode.removeChild(ex);
  var box=document.createElement('div');
  box.className='vbox'+(isMe?' me':'');box.id='vbox-'+pid;
  var v=document.createElement('video');
  v.autoplay=true;v.playsInline=true;v.muted=!!isMe;v.srcObject=stream;
  // Enable audio output on speaker (not earpiece) on mobile
  if(!isMe && v.setSinkId) v.setSinkId('default').catch(function(){});
  var lbl=document.createElement('div');lbl.className='vlabel';
  var r=G.room;
  lbl.textContent=isMe?(G.user&&G.user.displayName||'Você'):(r&&r.players&&r.players[pid]?r.players[pid].name:pid);
  box.appendChild(v);box.appendChild(lbl);wrap.appendChild(box);
}
function rmVBox(pid){var b=document.getElementById('vbox-'+pid);if(b) b.parentNode.removeChild(b);}
function watchSignals(){
  if(!G.roomId||!G.myId) return;
  DB.ref('rooms/'+G.roomId+'/videoSignal').on('value',function(snap){
    if(!snap.exists()) return;
    var sigs=snap.val();
    Object.keys(sigs).forEach(function(pid){
      if(pid===G.myId) return;
      if(sigs[pid].ready&&!G.peers[pid]&&G.localStream){if(G.myId>pid) createOffer(pid);}
      if(sigs[pid].offer&&sigs[pid].offer.to===G.myId&&!G.peers[pid]&&G.localStream) handleOffer(pid,sigs[pid].offer.sdp);
      if(sigs[pid].answer&&sigs[pid].answer.to===G.myId&&G.peers[pid]) G.peers[pid].setRemoteDescription(new RTCSessionDescription({type:'answer',sdp:sigs[pid].answer.sdp}));
      if(sigs[pid].ice) Object.keys(sigs[pid].ice).forEach(function(ik){
        var ic=sigs[pid].ice[ik];
        if(ic.to===G.myId&&G.peers[pid]) G.peers[pid].addIceCandidate(new RTCIceCandidate(ic.candidate)).catch(function(){});
      });
    });
  });
}
function mkPeer(pid){
  var pc=new RTCPeerConnection(ICE);G.peers[pid]=pc;
  if(G.localStream) G.localStream.getTracks().forEach(function(t){pc.addTrack(t,G.localStream);});
  pc.onicecandidate=function(e){if(e.candidate) DB.ref('rooms/'+G.roomId+'/videoSignal/'+G.myId+'/ice').push({to:pid,candidate:e.candidate.toJSON()});};
  pc.ontrack=function(e){if(e.streams&&e.streams[0]) addVBox(pid,e.streams[0],false);};
  pc.onconnectionstatechange=function(){if(pc.connectionState==='disconnected'||pc.connectionState==='failed'){rmVBox(pid);delete G.peers[pid];}};
  return pc;
}
function createOffer(pid){
  var pc=mkPeer(pid);
  pc.createOffer().then(function(o){return pc.setLocalDescription(o).then(function(){DB.ref('rooms/'+G.roomId+'/videoSignal/'+G.myId+'/offer').set({to:pid,sdp:o.sdp});});}).catch(function(){});
}
function handleOffer(pid,sdp){
  var pc=mkPeer(pid);
  pc.setRemoteDescription(new RTCSessionDescription({type:'offer',sdp:sdp})).then(function(){return pc.createAnswer();}).then(function(a){return pc.setLocalDescription(a).then(function(){DB.ref('rooms/'+G.roomId+'/videoSignal/'+G.myId+'/answer').set({to:pid,sdp:a.sdp});});}).catch(function(){});
}
function toggleMic(){
  if(!G.localStream) return;G.micOn=!G.micOn;
  G.localStream.getAudioTracks().forEach(function(t){t.enabled=G.micOn;});
  var btn=gid('btnMic');btn.textContent=G.micOn?'🎤':'🔇';btn.className='vcbtn '+(G.micOn?'on':'off');
  toast(G.micOn?'Mic ligado':'Mic desligado','in');
}
function toggleCam(){
  if(!G.localStream) return;G.camOn=!G.camOn;
  G.localStream.getVideoTracks().forEach(function(t){t.enabled=G.camOn;});
  var btn=gid('btnCam');btn.textContent=G.camOn?'📷':'🚫';btn.className='vcbtn '+(G.camOn?'on':'off');
  toast(G.camOn?'Câmera ligada':'Câmera desligada','in');
}
function toggleVideoPanel(){
  G.videoVisible=!G.videoVisible;
  gid('videoWrap').style.display=G.videoVisible?'flex':'none';
  gid('btnVid').textContent=G.videoVisible?'👁':'🙈';
}

// ============================================================
// WINNER / MENU / LOBBY
// ============================================================
// Track which players have already been celebrated
var G_celebrated = {};

function showWin(r){
  stopTimer();
  // Check for new finishers to celebrate
  var finishers=toArr(r.finishOrder||[]);
  for(var i=0;i<finishers.length;i++){
    var fid=finishers[i];
    if(!G_celebrated[fid]){
      G_celebrated[fid]=true;
      var fp=r.players&&r.players[fid];
      if(fp) showFinisherCelebration(fp, i+1, finishers.length, r);
      return; // show one at a time
    }
  }
  // All players finished - show final results
  if(r.status==='finished') showFinalResults(r);
}

function showFinisherCelebration(player, position, total, r){
  var trophies={1:'🏆',2:'🥈',3:'🥉'};
  var trophy=trophies[position]||'🎖️';
  var colors={1:'#f0c040',2:'#c0c8d8',3:'#c07030'};
  var color=colors[position]||'#5a6480';
  var labels={1:'1º Lugar — Campeão!',2:'2º Lugar — Prata!',3:'3º Lugar — Bronze!'};
  var label=labels[position]||'Participou!';

  // Full screen celebration overlay
  var overlay=document.createElement('div');
  overlay.id='celebOverlay';
  overlay.style.cssText='position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.92);'
    +'display:flex;flex-direction:column;align-items:center;justify-content:center;'
    +'animation:celebIn .4s cubic-bezier(.34,1.56,.64,1)';

  // Trophy tile (styled as Rummikub tile)
  var tileDiv=document.createElement('div');
  tileDiv.style.cssText='width:140px;height:180px;border-radius:20px;display:flex;flex-direction:column;'
    +'align-items:center;justify-content:center;margin-bottom:24px;'
    +'background:linear-gradient(145deg,'+color+','+color+'99);'
    +'box-shadow:0 0 60px '+color+'88,0 20px 60px rgba(0,0,0,.6);'
    +'border:3px solid '+color+';animation:trophyBounce .6s ease';
  tileDiv.innerHTML='<div style="font-size:4rem;line-height:1">'+trophy+'</div>'
    +'<div style="font-size:.8rem;font-weight:700;color:'+(position===1?'#0a0e1a':'#fff')+';margin-top:6px;letter-spacing:2px">'+label+'</div>';

  // Player avatar/photo - big
  var avDiv=document.createElement('div');
  avDiv.style.cssText='width:120px;height:120px;border-radius:50%;overflow:hidden;'
    +'border:4px solid '+color+';box-shadow:0 0 40px '+color+'66;margin-bottom:16px;'
    +'display:flex;align-items:center;justify-content:center;font-size:3.5rem;background:var(--sur2)';
  if(player.photo){
    avDiv.innerHTML='<img src="'+player.photo+'" style="width:100%;height:100%;object-fit:cover" alt="">';
  } else {
    avDiv.textContent=player.avatar||'😊';
  }

  // Player name
  var nameDiv=document.createElement('div');
  nameDiv.style.cssText='font-family:"Playfair Display",serif;font-size:2rem;font-weight:900;'
    +'color:'+color+';text-shadow:0 0 20px '+color+'88;text-align:center;margin-bottom:8px';
  nameDiv.textContent=player.name||'Jogador';

  // Subtitle
  var subDiv=document.createElement('div');
  subDiv.style.cssText='font-size:.9rem;color:var(--tx2);text-align:center';
  var remaining=total-position;
  subDiv.textContent=remaining>0?('Ainda faltam '+remaining+' jogador'+(remaining>1?'es':'')+'...'):'Jogo encerrado!';

  overlay.appendChild(tileDiv);
  overlay.appendChild(avDiv);
  overlay.appendChild(nameDiv);
  overlay.appendChild(subDiv);
  document.body.appendChild(overlay);

  launchConfetti();
  playWin();

  // Auto-dismiss after 4 seconds
  setTimeout(function(){
    overlay.style.animation='celebOut .4s ease forwards';
    setTimeout(function(){
      if(overlay.parentNode) overlay.parentNode.removeChild(overlay);
      // Check if game is fully finished
      var r2=G.room;
      if(r2&&r2.status==='finished') showFinalResults(r2);
    },400);
  },4000);

  // Update ranking for this position
  updateRanking(player.id,player.name,player.avatar,player.power,player.photo,position);
}

function showFinalResults(r){
  gid('winMod').classList.remove('hidden');
  var drb=gid('deleteRoomBtn');if(drb) drb.style.display=G.isHost?'block':'none';
  var finishers=toArr(r.finishOrder||[]);
  var pls=[];
  if(r.players) Object.keys(r.players).forEach(function(k){pls.push(r.players[k]);});
  pls.sort(function(a,b){return a.idx-b.idx;});

  // Build ordered results
  var ordered=[];
  finishers.forEach(function(fid){
    var p=r.players&&r.players[fid];
    if(p) ordered.push(p);
  });
  // Add any remaining (losers)
  pls.forEach(function(p){
    if(finishers.indexOf(p.id)<0) ordered.push(p);
  });

  var winner=ordered[0];
  gid('winname').textContent=winner?winner.name:'—';
  var medals=['🥇','🥈','🥉','😅'];
  var trophyColors=['#f0c040','#c0c8d8','#c07030','#5a6480'];
  var pts=[3,2,1,0];

  gid('ranking').innerHTML=ordered.map(function(p,i){
    var avHtml=p.photo?('<img src="'+p.photo+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="">'):(p.avatar||'😊');
    return '<div class="rkit" style="border-left:3px solid '+trophyColors[i]+';padding-left:10px">'
      +'<div style="font-size:1.1rem;width:28px">'+medals[i]+'</div>'
      +'<div style="width:36px;height:36px;border-radius:50%;overflow:hidden;display:flex;align-items:center;'
      +'justify-content:center;font-size:1rem;background:var(--sur2);border:2px solid '+trophyColors[i]+'">'+avHtml+'</div>'
      +'<div style="flex:1;font-weight:600">'+esc(p.name)+'</div>'
      +'<div style="font-size:.8rem;font-weight:700;color:'+trophyColors[i]+'">+'+pts[i]+' pts</div></div>';
  }).join('');
}
function doPlayAgain(){
  gid('winMod').classList.add('hidden');
  if(!G.isHost){toast('Aguardando o host reiniciar','in');return;}
  DB.ref('rooms/'+G.roomId).update({status:'waiting',table:[],pool:[],hands:{},history:{},currentTurn:null,winnerId:null,reactions:null,videoSignal:null});
  showScr('waitScr');bindWait(G.roomId);
}
function deleteRoom(){
  if(!G.isHost){toast('Só o host pode excluir','er');return;}
  if(!confirm('Excluir esta sala?')) return;
  var rid=G.roomId,room=G.room;
  if(room&&room.players) Object.keys(room.players).forEach(function(pid){DB.ref('users/'+pid+'/activeRoom').remove();});
  DB.ref('rooms/'+rid).remove();
  if(room&&room.code) DB.ref('codes/'+room.code).remove();
  gid('winMod').classList.add('hidden');
  stopTimer();
  if(G.roomOff){G.roomOff();G.roomOff=null;}
  if(G.chatOff){G.chatOff();G.chatOff=null;}
  G.roomId=null;G.room=null;G.staged=[];
  showScr('lobScr');loadRooms();loadRanking();
  toast('Sala excluída!','ok');
}
function goLobby(){
  gid('winMod').classList.add('hidden');gid('menuMod').classList.add('hidden');
  stopTimer();
  if(G.localStream){G.localStream.getTracks().forEach(function(t){t.stop();});G.localStream=null;}
  Object.keys(G.peers).forEach(function(pid){G.peers[pid].close();delete G.peers[pid];});
  gid('videoWrap').innerHTML='';gid('videoControls').classList.add('hidden');
  if(G.roomOff){G.roomOff();G.roomOff=null;}
  if(G.chatOff){G.chatOff();G.chatOff=null;}
  if(G.reactionOff){G.reactionOff();G.reactionOff=null;}
  if(G.myId) DB.ref('users/'+G.myId+'/activeRoom').remove();
  G.roomId=null;G.room=null;G.staged=[];
  showScr('lobScr');loadRooms();loadRanking();
}
function openMenu(){gid('menuMod').classList.remove('hidden');}
function closeMenu(){gid('menuMod').classList.add('hidden');}

// ============================================================
// MOBILE PANEL
// ============================================================
function mobPanel(tab){
  var r=G.room,html='';
  if(tab==='players'&&r){
    var pls=[];
    if(r.players) Object.keys(r.players).forEach(function(k){pls.push(r.players[k]);});
    pls.sort(function(a,b){return a.idx-b.idx;});
    html='<div style="padding:14px"><div style="font-size:.7rem;color:var(--tx3);font-weight:700;text-transform:uppercase;margin-bottom:11px">Jogadores</div>';
    pls.forEach(function(p){
      var h=normHand(r.hands&&r.hands[p.id]);
      var isTurn=r.currentTurn===p.id;
      var avHtml=p.photo?('<img src="'+p.photo+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="">'):(p.avatar||'😊');
      html+='<div style="display:flex;align-items:center;gap:9px;background:var(--bg3);border-radius:9px;padding:9px 12px;margin-bottom:7px;border:2px solid '+(isTurn?'var(--gld)':'transparent')+'">'
        +'<div style="width:34px;height:34px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:1.1rem;background:var(--sur2)">'+avHtml+'</div>'
        +'<div><div style="font-weight:500">'+esc(p.name)+(p.id===G.myId?' (você)':'')+'</div>'
        +'<div style="font-size:.72rem;color:var(--tx3)">'+h.length+' peças'+(isTurn?' ⏱':'')+'</div></div></div>';
    });
    html+='</div>';
  } else if(tab==='chat'){
    html='<div style="padding:14px"><div style="font-size:.7rem;color:var(--tx3);font-weight:700;text-transform:uppercase;margin-bottom:11px">Chat</div>'
      +gid('schat').innerHTML+'</div>'
      +'<div style="display:flex;gap:5px;padding:11px;border-top:1px solid var(--bdr)">'
      +'<input type="text" id="mcin" class="cin" placeholder="Mensagem..." onkeydown="if(event.key===\'Enter\')mobChat()">'
      +'<button class="csend" onclick="mobChat()">↑</button></div>';
  } else if(tab==='hist'&&r){
    var hist=[];
    if(r.history) Object.keys(r.history).forEach(function(k){hist.push(r.history[k]);});
    hist.sort(function(a,b){return b.ts-a.ts;});
    html='<div style="padding:14px"><div style="font-size:.7rem;color:var(--tx3);font-weight:700;text-transform:uppercase;margin-bottom:11px">Histórico</div>'
      +(hist.length?hist.slice(0,25).map(function(h){
        return '<div style="font-size:.72rem;padding:5px 0;border-bottom:1px solid var(--bdr);color:var(--tx3)"><span style="color:var(--tx2);font-weight:500">'+esc(h.pn)+'</span>: '+esc(h.ac)+'</div>';
      }).join(''):'<div style="color:var(--tx3)">Sem histórico</div>')+'</div>';
  }
  gid('mobcont').innerHTML=html;
  gid('mobMod').classList.remove('hidden');
}
function closeMobMod(){gid('mobMod').classList.add('hidden');}
function mobChat(){
  var inp=gid('mcin');if(!inp) return;
  var txt=(inp.value||'').trim();if(!txt||!G.roomId) return;
  inp.value='';
  var me=G.room&&G.room.players&&G.room.players[G.myId];
  DB.ref('rooms/'+G.roomId+'/chat').push({name:(me&&me.name)||'Jogador',text:txt,pidx:(me&&me.idx)||0,ts:Date.now()});
}

// ============================================================
// CELEBRATION ANIMATIONS (injected into page)
// ============================================================
(function(){
  var style=document.createElement('style');
  style.textContent=
    '@keyframes celebIn{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}'+
    '@keyframes celebOut{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(1.1)}}'+
    '@keyframes trophyBounce{0%{transform:translateY(-30px) scale(.8)}60%{transform:translateY(8px) scale(1.05)}100%{transform:translateY(0) scale(1)}}';
  document.head.appendChild(style);
})();

// ============================================================
// PUBLIC RANKING PAGE
// ============================================================
function showPublicRanking(){
  var mod=document.createElement('div');
  mod.style.cssText='position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.85);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto';
  var box=document.createElement('div');
  box.style.cssText='background:var(--bg2);border:1px solid var(--bdr2);border-radius:20px;padding:28px 24px;max-width:480px;width:100%;max-height:85vh;overflow-y:auto';
  var title=document.createElement('div');
  title.style.cssText='font-family:"Playfair Display",serif;font-size:1.6rem;font-weight:900;text-align:center;color:var(--gld);margin-bottom:6px';
  title.textContent='Hall da Fama';
  var sub=document.createElement('div');
  sub.style.cssText='text-align:center;font-size:.78rem;color:var(--tx3);margin-bottom:20px';
  sub.textContent='Ranking geral — RummiPlay Família';
  var list=document.createElement('div');
  list.id='pubRankList';
  list.innerHTML='<div style="text-align:center;color:var(--tx3)">Carregando...</div>';
  var btns=document.createElement('div');
  btns.style.cssText='margin-top:20px;display:flex;gap:8px';
  var btnCopy=document.createElement('button');
  btnCopy.className='btn btn-ghost btn-sm';
  btnCopy.style.flex='1';
  btnCopy.textContent='🔗 Copiar Link';
  btnCopy.onclick=cpRankLink;
  var btnClose=document.createElement('button');
  btnClose.className='btn btn-gold btn-sm';
  btnClose.style.flex='1';
  btnClose.textContent='Fechar';
  btnClose.onclick=function(){ mod.parentNode&&mod.parentNode.removeChild(mod); };
  btns.appendChild(btnCopy);
  btns.appendChild(btnClose);
  box.appendChild(title);
  box.appendChild(sub);
  box.appendChild(list);
  box.appendChild(btns);
  mod.appendChild(box);
  document.body.appendChild(mod);
  DB.ref('ranking').orderByChild('points').limitToLast(20).once('value').then(function(snap){
    var el=document.getElementById('pubRankList');
    if(!el) return;
    if(!snap.exists()||!snap.val()){
      el.innerHTML='<div style="text-align:center;color:var(--tx3);padding:20px">Nenhuma partida ainda!</div>';
      return;
    }
    var items=[];
    snap.forEach(function(c){ items.push(c.val()); });
    items.sort(function(a,b){ return (b.points||0)-(a.points||0)||(b.wins||0)-(a.wins||0); });
    var medals=['🥇','🥈','🥉'];
    var tColors=['#f0c040','#c0c8d8','#c07030'];
    el.innerHTML=items.map(function(p,i){
      var tc=tColors[i]||'#5a6480';
      var avHtml=p.photo
        ?('<img src="'+p.photo+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt="">')
        :(p.avatar||'😊');
      var trophies='';
      if(p.gold)   trophies+='🏆'+p.gold+' ';
      if(p.silver) trophies+='🥈'+p.silver+' ';
      if(p.bronze) trophies+='🥉'+(p.bronze||0);
      return '<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--bdr)">'
        +'<div style="font-size:'+(i<3?'1.1':'0.9')+'rem;width:28px;text-align:center">'+(medals[i]||(i+1)+'º')+'</div>'
        +'<div style="width:40px;height:40px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:1.2rem;background:var(--sur2);border:2px solid '+tc+';flex-shrink:0">'+avHtml+'</div>'
        +'<div style="flex:1;min-width:0">'
        +'<div style="font-weight:600;font-size:.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(p.name||'Jogador')+'</div>'
        +'<div style="font-size:.68rem;color:var(--tx3)">'+trophies+'</div>'
        +'</div>'
        +'<div style="text-align:right;flex-shrink:0">'
        +'<div style="font-weight:700;color:'+tc+';font-size:.95rem">'+(p.points||0)+' pts</div>'
        +'<div style="font-size:.65rem;color:var(--tx3)">'+(p.wins||0)+' vitórias</div>'
        +'</div></div>';
    }).join('');
  });
}

function cpRankLink(){
  var url=location.origin+location.pathname+'?ranking=1';
  navigator.clipboard.writeText(url).then(function(){toast('Link do ranking copiado!','ok');});
}

// ============================================================
// URL PARAMS
// ============================================================
(function(){
  var p=new URLSearchParams(location.search);
  var c=p.get('room');
  if(c){var inp=gid('jcode');if(inp) inp.value=c.toUpperCase();}
  // Auto-open ranking if ?ranking=1
  if(p.get('ranking')==='1'){
    AUTH.onAuthStateChanged(function(user){
      if(user) setTimeout(showPublicRanking,1000);
    });
  }
})();