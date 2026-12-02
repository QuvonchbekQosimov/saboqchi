import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export function classroomTLS(root, address) {
  const dir = path.join(root,'.local-tls');
  mkdirSync(dir,{recursive:true});
  const bundled = 'C:/Program Files/Git/usr/bin/openssl.exe';
  const openssl = existsSync(bundled) ? bundled : 'openssl';
  const run = (...args) => execFileSync(openssl,args,{cwd:dir,stdio:'pipe'});
  if (!existsSync(path.join(dir,'ca.pem'))) {
    run('req','-x509','-newkey','rsa:2048','-nodes','-days','365','-subj','/CN=Saboqchi Local Classroom CA','-addext','basicConstraints=critical,CA:TRUE,pathlen:0','-addext','keyUsage=critical,keyCertSign,cRLSign','-keyout','ca.key','-out','ca.pem');
    run('x509','-in','ca.pem','-outform','DER','-out','classroom-ca.cer');
  }
  const cert = path.join(dir,'server.pem');
  const addr = path.join(dir,'address');
  if (!existsSync(cert) || !existsSync(addr) || readFileSync(addr,'utf8') !== address) {
    run('req','-new','-newkey','rsa:2048','-nodes','-keyout','server.key','-out','server.csr','-subj','/CN=Saboqchi Classroom');
    writeFileSync(path.join(dir,'server.ext'),'subjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid,issuer\nbasicConstraints=critical,CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost,IP:127.0.0.1,IP:'+address+'\n');
    run('x509','-req','-in','server.csr','-CA','ca.pem','-CAkey','ca.key','-CAcreateserial','-days','90','-extfile','server.ext','-out','server.pem');
    writeFileSync(addr,address);
  }
  return {key:readFileSync(path.join(dir,'server.key')),cert:readFileSync(cert)};
}
