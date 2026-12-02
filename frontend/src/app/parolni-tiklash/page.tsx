import { PasswordRecovery } from "@/features/account/PasswordRecovery";
import { Site } from "@/features/marketing/SiteChrome";
import "../site.css";

export const metadata={title:"Parolni tiklash · Saboqchi"};
export default function RecoveryPage(){
  return <Site current="/parolni-tiklash"><div className="public-inner"><PasswordRecovery /></div></Site>;
}
