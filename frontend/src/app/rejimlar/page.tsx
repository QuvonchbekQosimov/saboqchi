import {ModeCards, Site} from "@/features/marketing/SiteChrome";
import "../site.css";
export const metadata={title:"Mashq rejimlari • Saboqchi"};
export default function Catalog(){return <Site current="/rejimlar"><section className="public-inner"><h1>Mashq <em>rejimlari</em></h1><p className="intro">Bugungi maqsadingizga mos rejimni tanlang. Har biri o‘z doskasi va suhbatiga ochiladi.</p><ModeCards full/></section></Site>}
