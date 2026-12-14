import {mkdtempSync, cpSync, existsSync, mkdirSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
const tmp = mkdtempSync(join(tmpdir(),"flexatar-"));
try {
  execFileSync("git",["clone","--depth","1","https://github.com/Flexatar/flexatar-media-element.git",join(tmp,"demo")],{stdio:"inherit"});
  const pub=join(tmp,"demo","public");
  mkdirSync("public/assets",{recursive:true});
  for (const name of ["scene.bundle.bin","emotion-insertions-v3.bundle.bin"]) {
    const source=join(pub,"assets",name);
    if (!existsSync(source)) throw new Error("Upstream asset not found: "+name);
    cpSync(source,join("public/assets",name));
  }
  cpSync(join(pub,"models"),"public/models",{recursive:true});
  console.log("Flexatar runtime assets installed. Your teacher files were not changed.");
} finally {rmSync(tmp,{recursive:true,force:true});}
