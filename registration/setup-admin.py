#!/usr/bin/env python3
from pathlib import Path
from getpass import getpass
import hashlib, secrets, os
p=Path('/etc/girlsclub/registration.env')
if os.geteuid()!=0 or not p.is_file():raise SystemExit('Run as root after registration setup')
pw=getpass('New Girls Club administrator password (at least 16 characters): ')
if len(pw)<16 or len(pw)>256 or pw!=getpass('Confirm password: '):raise SystemExit('Passwords invalid or do not match')
salt=secrets.token_hex(16)
h=hashlib.scrypt(pw.encode(),salt=salt.encode(),n=16384,r=8,p=1,dklen=64).hex()
lines=[l for l in p.read_text().splitlines() if not l.startswith(('GC_ADMIN_HASH=','GC_ADMIN_SALT='))]
tmp=p.with_name('registration.env.new')
fd=os.open(tmp,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
with os.fdopen(fd,'w') as out:out.write('\n'.join(lines+[f'GC_ADMIN_SALT={salt}',f'GC_ADMIN_HASH={h}'])+'\n')
os.replace(tmp,p)
print('Admin credential configured. Restart the Girls Club service to apply.')
