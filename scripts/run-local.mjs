const [mode,...args]=process.argv.slice(2);
if(!['dev','start'].includes(mode))throw Error('Next.js ishga tushirish rejimini tanlang.');

const options=[];
for(let index=0;index<args.length;index++){
  const argument=args[index];
  const inline=/^(?:--port|-p)=(.+)$/.exec(argument);
  if(inline){process.env.HACKATHON_PORT=inline[1];continue;}
  if(argument==='--port' || argument==='-p'){
    if(!args[index+1])throw Error('Port raqamini kiriting.');
    process.env.HACKATHON_PORT=args[++index];continue;
  }
  if(/^(-H|--hostname)(?:=|$)/.test(argument))throw Error('Mahalliy server host manzilini o‘zi tanlaydi.');
  options.push(argument);
}

const {startSaboqchi}=await import('./hackathon.mjs');
await startSaboqchi(mode,options);
