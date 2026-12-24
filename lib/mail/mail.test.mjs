import json,glob,os
fs=sorted(glob.glob(os.path.expanduser('~/.claude/projects/-Users-romanbolshiyanov-web4-node-starter-kit/*.jsonl')),key=os.path.getmtime)[-3:]
for f in fs:
    for l in open(f):
        if 'npm run test:mail' not in l or '"tool_use"' not in l: continue
        d=json.loads(l)
        for c in d.get('message',{}).get('content',[]):
            if isinstance(c,dict) and c.get('type')=='tool_use' and "cat > lib/mail/mail.test.mjs <<'EOF'" in c.get('input',{}).get('command',''):
                s=c['input']['command']; a=s.index("<<'EOF'\n")+8; b=s.index("\nEOF\n",a)
                open('lib/mail/mail.test.mjs','w').write(s[a:b]+'\n'); print('written',b-a)
p='lib/mail/post-office.test-server.mjs'; s=open(p).read()
if 'make:' not in s: open(p,'w').write(s.replace("    count: (folder)","    make: (folder) => imap.createMailbox(folder),\n    count: (folder)"))
