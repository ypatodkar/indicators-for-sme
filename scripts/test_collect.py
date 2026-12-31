import json
import unittest
from pathlib import Path
import collect as C

class Tests(unittest.TestCase):
    def test_yoy_same_base(self):
        rows=C.inflation('wpi',{'2025-11':100,'2026-11':112,'2026-10':113})
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]['value'],12)
    def test_cpi_reject_child(self):
        row=dict(base_year='2024',series='Current',year=2026,month='November',state='All India',sector='Combined',division='Food and beverages',group='Food',**{'class':None},sub_class=None,item=None,inflation='9.04')
        self.assertEqual(C.cpi_row(row,'food')['value'],9.04)
        row['class']='Cereals'
        self.assertIsNone(C.cpi_row(row,'food'))
    def test_wpi_reject_wrong_group_or_child(self):
        row=dict(base_year='2022-23',year=2026,month='November',major_group='Fuel & Power',group=None,sub_group=None,sub_sub_group=None,item=None,index_value='115.7')
        self.assertEqual(C.wpi_row(row,'Fuel & Power','2026-11'),('2026-11',115.7))
        self.assertIsNone(C.wpi_row(row,'Primary Articles'))
        row['group']='Coal'
        self.assertIsNone(C.wpi_row(row,'Fuel & Power'))
    def test_monthly_last_observation(self):
        r=C.monthly_last('fx',[('2026-11-01',90),('2026-11-30',92),('2026-11-29',91),('2026-12-02',None)],'2026-01-01')
        self.assertEqual(r[0]['value'],92)
        self.assertEqual(r[0]['observation_date'],'2026-11-30')
    def test_snapshot_unique_attributed(self):
        from math import isfinite
        d=json.loads(C.OUT.read_text())
        self.assertTrue(d['observations'])
        seen=set()
        for r in d['observations']:
            key=(r['indicator'],r['month'])
            self.assertNotIn(key,seen);seen.add(key)
            self.assertIn(r['indicator'],C.SOURCES)
            self.assertTrue(isfinite(r['value']))
            self.assertEqual(r['source'],C.SOURCES[r['indicator']])
            self.assertEqual(r['source_url'],C.URLS[r['indicator']])

if __name__=='__main__':unittest.main()
