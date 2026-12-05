from pathlib import Path
import asyncio,json
from pip._vendor import truststore
truststore.inject_into_ssl()
import edge_tts
ROOT=Path(__file__).resolve().parents[1]
async def main():
    dest=ROOT/'voice-neural-source';dest.mkdir(exist_ok=True)
    lines=json.loads((ROOT/'voice-lines.json').read_text(encoding='utf-8-sig'))
    for line in lines:
        out=dest/(line['id']+'.mp3')
        if out.exists() and out.stat().st_size>1000:continue
        await edge_tts.Communicate(line['text'],voice='en-US-JennyNeural',rate='-3%',pitch='+0Hz').save(str(out))
        print('Rendered',line['id'],flush=True)
    (dest/'source.json').write_text(json.dumps({'provider':'Microsoft Edge online neural speech via edge-tts','voice':'en-US-JennyNeural','rate':'-3%','pitch':'+0Hz','purpose':'Local voice review','source_docs':'https://github.com/rany2/edge-tts'},indent=2))
asyncio.run(main())
