#!/usr/bin/env python3
"""Build an attributed, monthly economic snapshot from publisher data. No API keys needed."""
import argparse
import calendar
import concurrent.futures
import csv
import datetime as dt
import io
import json
import math
import pathlib
import time
import urllib.parse
import urllib.request
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'indicators.json'
BASE = 'https://api.mospi.gov.in'
CPI = '/api/cpi/getCPIData'
WPI = '/api/wpi/getWpiRecords'
GROUPS = {'primary': ('1100000000', 'Primary Articles', 151),
          'energy': ('1200000000', 'Fuel & Power', 38),
          'manufactured': ('1300000000', 'Manufactured Products', 946)}
SOURCES = {'cpi':'MoSPI CPI (2024 base)', 'food':'MoSPI CPI (2024 base)', 'transport':'MoSPI CPI (2024 base)',
           **{x:'MoSPI WPI (2022-23 base; calculated YoY)' for x in ('wpi',*GROUPS)},
           'fx':'Federal Reserve H.10 via FRED', 'crude':'US EIA Brent via FRED', 'repo':'BIS / RBI policy rate'}
URLS = {'cpi':'https://esankhyiki.mospi.gov.in/macroindicators?product=cpi&tab=api',
        'food':'https://esankhyiki.mospi.gov.in/macroindicators?product=cpi&tab=api',
        'transport':'https://esankhyiki.mospi.gov.in/macroindicators?product=cpi&tab=api',
        **{x:'https://esankhyiki.mospi.gov.in/macroindicators?product=wpi&tab=api' for x in ('wpi',*GROUPS)},
        'fx':'https://fred.stlouisfed.org/series/DEXINUS','crude':'https://fred.stlouisfed.org/series/DCOILBRENTEU',
        'repo':'https://data.bis.org/topics/CBPOL/BIS%2CWS_CBPOL%2C1.0/D.IN'}

def fetch(url, params=None):
    if params: url += '?' + urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            req=urllib.request.Request(url)
            with urllib.request.urlopen(req,timeout=25) as response: return response.read()
        except (OSError, urllib.error.URLError):
            if attempt == 2: raise
            time.sleep(2**attempt)

def mospi(path, **kw):
    payload=json.loads(fetch(BASE+path, {'Format':'JSON', **kw}))
    if payload.get('statusCode') is not True or not isinstance(payload.get('data'),list):
        raise ValueError('Unexpected MoSPI response')
    return payload

def number(val):
    try:
        n=float(val)
        return n if math.isfinite(n) else None
    except (ValueError, TypeError): return None

def period(row):
    return f"{int(row['year']):04d}-{list(calendar.month_name).index(row['month']):02d}"

def shift(month, offset):
    y,m=map(int, month.split('-')); count=y*12+m-1+offset
    return f'{count//12:04d}-{count%12+1:02d}'

def observation(indicator, month, value, date=None):
    return {'indicator':indicator,'month':month,'value':round(value,4),'source':SOURCES[indicator],'source_url':URLS[indicator],
            **({'observation_date':date} if date else {})}

def cpi_row(row, indicator):
    if row.get('base_year')!='2024' or row.get('state')!='All India' or row.get('sector')!='Combined' or row.get('series')!='Current': return None
    if any(row.get(k) is not None for k in ('class','sub_class','item')): return None
    wanted={'cpi':('CPI (General)',None),'food':('Food and beverages','Food'),'transport':('Transport',None)}[indicator]
    if (row.get('division'),row.get('group'))!=wanted: return None
    val=number(row.get('inflation'))
    return observation(indicator,period(row),val) if val is not None and val>=-100 else None

def cpi_headline(today):
    output=[]
    for y in range(max(2025,today.year-5),today.year+1):
        p=mospi(CPI,base_year='2024',series='Current',year=y,state_code=1,sector_code=3,division_code=0,limit=100,page=1)
        output.extend(o for r in p['data'] if (o:=cpi_row(r,'cpi')))
    return output

def cpi_component(indicator,month):
    y,m=month.split('-')
    filters={'group_code':1} if indicator=='food' else {'division_code':7}
    p=mospi(CPI,base_year='2024',series='Current',year=y,month_code=int(m),state_code=1,sector_code=3,limit=10,page=1,**filters)
    rows=[o for r in p['data'] if (o:=cpi_row(r,indicator)) and o['month']==month]
    if p['data'] and len(rows)!=1: raise ValueError('CPI aggregate is missing or ambiguous')
    return rows[0] if rows else None

def wpi_row(row,name,month=None):
    if row.get('base_year')!='2022-23' or row.get('major_group')!=name or any(row.get(k) is not None for k in ('group','sub_group','sub_sub_group','item')): return None
    if month and period(row)!=month: return None
    val=number(row.get('index_value'))
    return (period(row),val) if val is not None and val>0 else None

def wpi_headline(today):
    out={}
    for year in range(2023,today.year+1):
        p=mospi(WPI,base_year='2022-23',year=year,major_group_code='1000000000',limit=100,page=1)
        for row in p['data']:
            if item:=wpi_row(row,'Wholesale Price Index'):out[item[0]]=item[1]
    return out

def wpi_component(indicator,month):
    code,name,hint=GROUPS[indicator]
    y,m=month.split('-')
    query={'base_year':'2022-23','year':y,'month_code':int(m),'major_group_code':code,'limit':1}
    p=mospi(WPI,**query,page=hint)
    total=p.get('meta_data',{}).get('totalRecords')
    if total==0:return None
    if isinstance(total,int) and total>0 and total!=hint:p=mospi(WPI,**query,page=total)
    for row in p['data']:
        if item:=wpi_row(row,name,month): return item[1]
    # No assumptions about an upstream ordering change: fail closed, retain prior data.
    raise ValueError('WPI aggregate missing or ambiguous')

def inflation(indicator, indices):
    return [observation(indicator,m,(v/indices[shift(m,-12)]-1)*100) for m,v in indices.items()
            if shift(m,-12) in indices and indices[shift(m,-12)]>0]

def fred(indicator,series,start):
    raw=fetch('https://fred.stlouisfed.org/graph/fredgraph.csv',{'id':series,'cosd':start}).decode('utf-8-sig')
    reader=csv.DictReader(io.StringIO(raw))
    if series not in (reader.fieldnames or []):raise ValueError('Invalid FRED CSV')
    return monthly_last(indicator,[(r.get('observation_date') or r.get('DATE'),number(r.get(series))) for r in reader],start)

def monthly_last(indicator,rows,start):
    latest={}
    for date,val in rows:
        if not date or val is None or val<0 or (indicator!='repo' and val==0):continue
        try:dt.date.fromisoformat(date)
        except ValueError:continue
        if date<start:continue
        m=date[:7]
        if m not in latest or date>latest[m][0]:latest[m]=(date,val)
    return [observation(indicator,m,v,d) for m,(d,v) in sorted(latest.items())]

def bis(start):
    raw=fetch('https://data.bis.org/static/bulk/WS_CBPOL_csv_flat.zip')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        files=[n for n in z.namelist() if n.lower().endswith('.csv')]
        if len(files)!=1:raise ValueError('Unexpected BIS archive')
        with z.open(files[0]) as file:
            reader=csv.DictReader(io.TextIOWrapper(file,encoding='utf-8-sig'))
            fields=reader.fieldnames or []
            def key(name):
                return next(k for k in fields if k.split(':')[0].strip()==name)
            freq,area,period_key,value=map(key,['FREQ','REF_AREA','TIME_PERIOD','OBS_VALUE'])
            return monthly_last('repo',[(r[period_key],number(r[value])) for r in reader if r[freq].split(':')[0].strip()=='D' and r[area].split(':')[0].strip()=='IN'],start)

def collect(months=4):
    today=dt.date.today(); current=today.strftime('%Y-%m'); cutoff=current
    target=[shift(current,-i) for i in range(1,months+1)]
    previous=json.loads(OUT.read_text()) if OUT.exists() else {'observations':[],'status':{}}
    data={(r['indicator'],r['month']):r for r in previous.get('observations',[])}
    status=previous.get('status',{}); errors={}
    def update(indicator, observations):
        rows=[r for r in observations if r['month']<=cutoff]
        if not rows:raise ValueError('No matching observations')
        for r in rows:data[(r['indicator'],r['month'])]=r
    def run(indicator,fn):
        try:update(indicator,fn())
        except Exception as exc:errors[indicator]=str(exc)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        tasks=[pool.submit(run,k,fn) for k,fn in {
            'cpi':lambda:cpi_headline(today),'wpi':lambda:inflation('wpi',wpi_headline(today)),
            'fx':lambda:fred('fx','DEXINUS',f'{today.year-5}-01-01'),
            'crude':lambda:fred('crude','DCOILBRENTEU',f'{today.year-5}-01-01'),
            'repo':lambda:bis(f'{today.year-5}-01-01')}.items()]
        for task in tasks:task.result()
    # Monthly components: targeted range, fetch the comparable previous-year WPI index.
    # The latest four completed months are always revisited to capture revisions.
    def component(indicator,m):
        if indicator in ('food','transport'): return cpi_component(indicator,m)
        a=wpi_component(indicator,m); b=wpi_component(indicator,shift(m,-12))
        return observation(indicator,m,(a/b-1)*100) if a and b else None
    for indicator in ('food','transport',*GROUPS):
        rows=[]
        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
            jobs={pool.submit(component,indicator,m):m for m in target if m>='2025-01'}
            for job in concurrent.futures.as_completed(jobs):
                try:
                    if result:=job.result(): rows.append(result)
                except Exception as exc:errors[indicator]=str(exc)
        if rows:update(indicator,rows)
        elif indicator not in errors:errors[indicator]='No matching observations'
    for k in SOURCES:
        latest=max((m for (id,m) in data if id==k),default=None)
        status[k]={'state':'error' if k in errors else 'ok','latest_month':latest}
        if k in errors:print(f'{k}: update failed; retaining prior observations: {errors[k]}')
        else:print(f'{k}: latest {latest}')
    if not data:raise RuntimeError('No data available; existing file left intact')
    result={'observations':sorted(data.values(),key=lambda x:(x['indicator'],x['month'])),'status':status}
    # Only rewrite on meaningful changes so daily polling does not trigger empty deployments.
    if result!=previous:
        OUT.parent.mkdir(exist_ok=True); temp=OUT.with_suffix('.tmp')
        temp.write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n');temp.replace(OUT)
    return errors

if __name__=='__main__':
    parser=argparse.ArgumentParser(); parser.add_argument('--months',type=int,default=4)
    args=parser.parse_args()
    if not 1<=args.months<=36:parser.error('months must be 1–36')
    errors=collect(args.months)
    if errors:print('Partial refresh; inspect source status in the snapshot.')
