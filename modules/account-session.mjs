export async function accountFor(req, upstream=process.env.SABOQCHI_INTERNAL_BACKEND){
  if(!req.headers.cookie?.split(/; */).some(cookie=>cookie.startsWith('saboqchi_account=')))return null;
  if(!upstream)throw Object.assign(Error('Hisob xizmati sozlanmagan.'),{status:503});
  try{
    const response=await fetch(new URL('/api/auth/session',upstream),{
      headers:{Cookie:req.headers.cookie},signal:AbortSignal.timeout(3500),cache:'no-store',
    });
    if(!response.ok)throw Error('Hisob xizmati javob bermadi.');
    return (await response.json()).account?.id || null;
  }catch{
    throw Object.assign(Error('Hisob xizmatiga ulanib bo‘lmadi.'),{status:503});
  }
}
