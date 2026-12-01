import {Site,StartLink} from "@/features/marketing/SiteChrome";
import "../site.css";
export const metadata={title:"Qo‘llanma • Saboqchi"};
const steps=[
["Mavzu va rejimni tanlang","Erkin savol uchun Umumiy rejimini oching. Mavzuni mashq qilish, ishni himoya qilish yoki dars o‘tish uchun tegishli rejimni tanlang."],
["Doskada fikringizni ko‘rsating","Matn yozing, shakl chizing yoki ovoz bilan tushuntiring. AI yordamchi chizma taklif qilsa, uni doskaga qo‘shishni o‘zingiz tasdiqlaysiz."],
["Savolga javob bering","Ovozli javobdagi formula xato yozilsa, matnini tuzating. Dars o‘tish rejimida qo‘l ko‘targan AI o‘quvchiga so‘z bering."],
["Xulosaga qayting","Mashq oxirida qaysi fikrlar dalil bilan tasdiqlangani va qaysi savollar ochiq qolganini ko‘ring. Xulosani yuklab olishingiz mumkin."]
];
export default function Guide(){return <Site current="/qollanma"><section className="public-inner"><h1>Saboqchi bilan <em>ilk mashq</em></h1><div className="guide-list">{steps.map(([title,body],i)=><article key={title}><b>0{i+1}</b><div><h2>{title}</h2><p>{body}</p></div></article>)}</div><StartLink/></section></Site>}
