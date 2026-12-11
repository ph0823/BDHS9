import json, pathlib, subprocess, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    tmp=pathlib.Path(tmp); bank=tmp/'bank.json'; answers=tmp/'answers.json'
    subprocess.run(['node','tests/string_bank_test.js',str(bank)],cwd=root,check=True)
    data=json.loads(bank.read_text()); actual=[]
    for p in range(1,45):
        exe=tmp/('c'+str(p))
        subprocess.run(['g++','-std=c++17','-O2','-DPROBLEM='+str(p),str(root/'tests/string_reference.cpp'),'-o',str(exe)],check=True)
        for index,(inp,expected) in enumerate(data[str(p)],1):
            proc=subprocess.run([str(exe)],input=inp.encode('ascii'),stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=5,check=True)
            actual.append([p,index,proc.stdout.decode('ascii'),expected])
        print('C%02d: %d tests executed'%(p,len(data[str(p)])),flush=True)
    answers.write_text(json.dumps(actual))
    subprocess.run(['node','tests/string_compare_results.js',str(answers)],cwd=root,check=True)
