import { request, type FullConfig } from "@playwright/test";

export default async function seedTestAccounts(config: FullConfig) {
  const baseURL=config.projects[0].use.baseURL;
  const states=[];
  for(const name of ["Ustoz","Aziza","Jamshid"]){
    const context=await request.newContext({baseURL});
    try{
      const signup=await context.post("/api/auth/register",{
        headers:{"X-Saboqchi-Account":"1"},
        data:{name,email:`e2e-${crypto.randomUUID()}@example.com`,password:"saboqchi test passphrase"},
      });
      if(signup.status()!==201)throw new Error("Test account creation returned "+signup.status());
      states.push((await context.storageState()).cookies);
    }finally{await context.dispose();}
  }
  process.env.SABOQCHI_TEST_ACCOUNTS=JSON.stringify(states);
}
