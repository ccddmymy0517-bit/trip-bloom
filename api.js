/* Trip Bloom PWA transport v2.1. Never use no-cors or auto-retry writes. */
const TB_API_METHODS = Object.freeze([
  'ping','loginWithKey','getHomeData','logoutSession','getMembers','createInvitation',
  'getInvitationInfo','acceptInvitation','getInvitations','revokeInvitation','removeMember',
  'reissueMemberKey','getWishlistData','previewWishLink','createWish','updateWish','deleteWish',
  'setWishReaction','setWishImageApproval','searchPlaces','getPlaceCard','getTripPlanner','writeTripPlanner'
]);
const TB_READ_METHODS = new Set(['ping','getHomeData','getMembers','getInvitationInfo','getInvitations','getWishlistData','previewWishLink','searchPlaces','getPlaceCard','getTripPlanner']);
function tripBloomApiUrl_() {
  const url = String(TRIP_BLOOM_API_URL || '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) throw new Error('接続先のGAS URLが未設定です。config.jsを確認してください。');
  return url;
}
async function tripBloomRequest_(method, args) {
  const endpoint = tripBloomApiUrl_();
  const controller = new AbortController();
  const timeout = setTimeout(function(){controller.abort();}, TB_READ_METHODS.has(method) ? 45000 : 90000);
  let body;
  try {
    const response = await fetch(endpoint, {
      method:'POST', headers:{'Content-Type':'text/plain;charset=UTF-8'},
      body:JSON.stringify({method:method,args:args}), mode:'cors', credentials:'omit',
      redirect:'follow', cache:'no-store', referrerPolicy:'no-referrer', signal:controller.signal
    });
    if (!response.ok) throw new Error('HTTP '+response.status);
    body = await response.json();
    if (!body || typeof body.ok !== 'boolean') throw new Error('Invalid response');
  } catch (error) {
    const err = new Error(TB_READ_METHODS.has(method)
      ? '通信できませんでした。接続先・通信環境を確認して再度お試しください。'
      : '通信が途切れました。サーバーで処理済みの場合があります。再操作する前に一覧を確認してください。');
    err.network = true;
    throw err;
  } finally { clearTimeout(timeout); }
  if (!body.ok) throw new Error(typeof body.error === 'string' ? body.error : '処理に失敗しました。');
  return body.data;
}
function tripBloomApi() {
  let success = function(){};
  let failure = function(error){ console.error(error.message); };
  const chain = {
    withSuccessHandler: function(fn) {success=fn; return chain;},
    withFailureHandler: function(fn) {failure=fn; return chain;}
  };
  TB_API_METHODS.forEach(function(method){
    chain[method] = function(...args) {
      tripBloomRequest_(method,args).then(function(data){
        success(data);
      },function(error){
        // Only invalidate the currently active authenticated session; no logout for invite/login errors.
        if (!error.network && typeof authToken !== 'undefined' && authToken && args[0] === authToken &&
          !['getHomeData','loginWithKey','acceptInvitation','getInvitationInfo','logoutSession'].includes(method) &&
          /ログインが必要|ログインが無効|ログインの有効期限|ログイン情報が無効|再度ログイン|旅行へのアクセス権限/.test(error.message)) {
          clearLoginState(); showLogin(error.message); return;
        }
        failure(error);
      }).catch(function(error){console.error('Trip Bloom UI: '+error.message);});
    };
  });
  return chain;
}
function tripBloomLocation_(callback) {
  const parameter = Object.create(null);
  new URLSearchParams(location.search).forEach(function(value,key){if (!(key in parameter)) parameter[key]=value;});
  callback({hash:location.hash,parameter:parameter});
}
