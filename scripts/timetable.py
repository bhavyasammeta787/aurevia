"""Run from the project root with a reclaim.city APSRTC GTFS zip. See README."""
import gzip,io,csv,json,sys,zipfile,collections
from pathlib import Path
feed=zipfile.ZipFile(sys.argv[1])
def rows(name):
    with feed.open(name+'.txt') as source:
        yield from csv.DictReader(io.TextIOWrapper(source, encoding='utf-8-sig'))
info=next(rows('feed_info'))
cal=list(rows('calendar'))
assert len(cal)==1 and cal[0]['service_id']=='daily'
stops=[[r['stop_id'], r['stop_name'], round(float(r['stop_lat']),5),round(float(r['stop_lon']),5),0] for r in rows('stops')]
byId={s[0]:i for i,s in enumerate(stops)}
trips={t['trip_id']:[t['trip_id'],t['trip_short_name'],t['trip_type'],[]] for t in rows('trips') if t['service_id']=='daily' and t['trip_type']!='Parking'}
for r in rows('stop_times'):
    if r['trip_id'] not in trips: continue
    entries=trips[r['trip_id']][3]
    s=byId[r['stop_id']]
    tm=r['departure_time']
    minute=-1
    if tm:
        h,m,_=map(int,tm.split(':'))
        minute=h*60+m
        stops[s][4]+=1
    entries.extend([s,minute,int(r['stop_sequence'])])
data=dict(stops=stops,trips=[t for t in trips.values() if len(t[3])>=6],version=info['feed_version'],start=cal[0]['start_date'],end=cal[0]['end_date'])
path=Path('public/data/apsrtc.bin')
path.write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=8,mtime=0))
print(path, path.stat().st_size, len(stops), len(data['trips']))
