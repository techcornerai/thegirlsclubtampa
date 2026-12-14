export function validate(input) {
 if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
 const {name,email,phone,consent,website}=input;
 if (website || typeof name!=='string'||typeof email!=='string'||typeof phone!=='string'||consent!==true) return null;
 const n=name.trim().replace(/\s+/g,' '), e=email.trim().toLowerCase();
 let p=phone.trim().replace(/[\s().-]/g,'');
 if (/^\d{10}$/.test(p)) p='+1'+p;
 else if (/^1\d{10}$/.test(p)) p='+'+p;
 if(n.length<2||n.length>120||/[\x00-\x1f\x7f]/.test(n)||e.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)||! /^\+[1-9]\d{7,14}$/.test(p))return null;
 return {name:n,email:e,phone:p};
}
