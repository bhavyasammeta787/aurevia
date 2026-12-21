"""Package the local client and Android source in a private, signed test build."""
from pathlib import Path
import gzip
import json
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
import zipfile

here = Path(__file__).resolve().parent
project = here.parent
sdk = Path(os.environ.get('ANDROID_HOME', str(Path.home()/'Android'/'Sdk')))
tools = Path(os.environ.get('ANDROID_TOOLS', str(sdk/'build-tools'/'35.0.0')))
platform = Path(os.environ.get('ANDROID_JAR', str(sdk/'platforms'/'android-35'/'android.jar')))
out = Path(sys.argv[1] if len(sys.argv)>1 else project.parent/'Aurevia.apk').resolve()


def run(*args, env=None):
    subprocess.run([str(a) for a in args], check=True, env=env)


def tool(name):
    suffix = '.exe' if os.name=='nt' else ''
    return tools / (name+suffix)


def prepare(path):
    path.mkdir(parents=True)
    public = project/'public'
    for name in ['aurevia.png', 'favicon.svg']:
        shutil.copy(public/name, path/name)
    shutil.copytree(public/'fonts',path/'fonts')
    shutil.copytree(project/'local'/'licenses', path/'licenses')
    shutil.copy(public/'data'/'ODbL.txt',path/'licenses'/'ODbL.txt')
    # This file loads as a normal bundled script. No file URL fetch or cross-origin grants.
    raw = gzip.decompress((public/'data'/'apsrtc.bin').read_bytes())
    assert len(json.loads(raw)['trips']) > 0
    (path/'schedule.js').write_bytes(b'window.aureviaSchedule='+raw+b';')
    styles=(project/'app'/'globals.css').read_text(encoding='utf-8').replace('"/fonts/','"./fonts/')
    (path/'globals.css').write_text(styles,encoding='utf-8')
    shutil.copy(project/'local'/'client.js',path/'client.js')
    html=(project/'local'/'index.html').read_text(encoding='utf-8')
    html=html.replace('<html lang="en">','<html lang="en" data-android>').replace('href="/','href="./')
    html=html.replace('<script defer src="/client.js"></script>', '''<script defer src="./schedule.js"></script>
    <script defer src="./client.js"></script>''')
    html=html.replace('<div id="root"></div>','<div id="root"><main class="shell"><h1>Aurevia</h1><p>Opening the offline timetable…</p><p>If this message stays on screen, update Android System WebView and reopen the app.</p></main></div>')
    assert 'data-android' in html and 'schedule.js' in html
    (path/'index.html').write_text(html, encoding='utf-8')


def package(work):
    assets = work/'assets'
    prepare(assets)
    classes=work/'classes'
    dex=work/'dex'
    classes.mkdir()
    dex.mkdir()
    if shutil.which('javac'):
        compiler=['javac']
    else:
        compiler=['java','-m','jdk.compiler/com.sun.tools.javac.Main']
    run(*compiler,'-source','8','-target','8','-Xlint:-options','-classpath',platform,
        '-encoding','UTF-8','-d',classes,*sorted((here/'src').rglob('*.java')))
    run('java','-cp',tools/'lib'/'d8.jar','com.android.tools.r8.D8','--release',
        '--min-api','26','--lib',platform,'--output',dex,*sorted(classes.rglob('*.class')))
    run(tool('aapt2'),'compile','--dir',here/'res','-o',work/'res.zip')
    raw=work/'base.apk'
    run(tool('aapt2'),'link','-o',raw,'-I',platform,'--manifest',here/'AndroidManifest.xml',
        '-A',assets,work/'res.zip')
    with zipfile.ZipFile(raw,'a') as z:
        z.write(dex/'classes.dex','classes.dex',compress_type=zipfile.ZIP_DEFLATED)
    aligned=work/'aligned.apk'
    run(tool('zipalign'),'-f','4',raw,aligned)
    env=dict(os.environ)
    if 'AUREVIA_KEYSTORE' in env:
        key=Path(env['AUREVIA_KEYSTORE'])
        if not env.get('AUREVIA_STORE_PASSWORD'):
            raise ValueError('Set AUREVIA_STORE_PASSWORD for your keystore.')
    else:
        key=work/'demo.p12'
        env['AUREVIA_STORE_PASSWORD']=secrets.token_hex(24)
        run('keytool','-genkeypair','-alias','aurevia','-keyalg','RSA','-keysize','3072',
            '-keystore',key,'-storetype','PKCS12','-storepass:env','AUREVIA_STORE_PASSWORD',
            '-dname','CN=Aurevia Local Test, O=Smart Transit Demo','-validity','10000',env=env)
    signer=['java','-jar',tools/'lib'/'apksigner.jar']
    run(*signer,'sign','--ks',key,'--ks-pass','env:AUREVIA_STORE_PASSWORD',
        '--v4-signing-enabled','false','--out',out,aligned,env=env)
    run(*signer,'verify','--verbose','--print-certs',out)
    run(tool('zipalign'),'-c','4',out)
    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None
        for name in ['index.html','client.js','schedule.js','globals.css','aurevia.png','favicon.svg']:
            assert z.read('assets/'+name)==(assets/name).read_bytes(),name
    print('Built',out)


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        package(Path(folder))
