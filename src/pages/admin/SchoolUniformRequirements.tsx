import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Download, FileUp, Loader2, RefreshCw } from 'lucide-react';

type School = { id: string; name: string };
type Requirement = { id: string; school_id: string; uniform_type: string; colour: string; specification: string | null; school?: { name: string } | null };

const TEMPLATE = 'school_name,uniform_type,colour,specification\nSt Peter\'s Mumias Boys High School,Long-sleeved shirt,Sky blue,Maroon collar lining; school badge\n';

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"' && line[i + 1] === '"' && quoted) { value += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { cells.push(value.trim()); value = ''; }
    else value += char;
  }
  cells.push(value.trim());
  return cells;
}

const schoolKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export default function SchoolUniformRequirements() {
  const [schools, setSchools] = useState<School[]>([]);
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  const refresh = async () => {
    setLoading(true);
    const [{ data: schoolRows, error: schoolError }, { data: rows, error }] = await Promise.all([
      supabase.from('schools').select('id,name').order('name'),
      supabase.from('school_uniform_requirements' as any).select('id,school_id,uniform_type,colour,specification,school:schools(name)').order('uniform_type'),
    ]);
    if (schoolError || error) {
      toast.error(error?.message || schoolError?.message || 'Could not load uniform requirements');
    } else {
      setSchools((schoolRows || []) as School[]);
      setRequirements((rows || []) as unknown as Requirement[]);
    }
    setLoading(false);
  };

  useEffect(() => { void refresh(); }, []);

  const downloadTemplate = () => {
    const blob = new Blob([TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'school-uniform-requirements-template.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importCsv = async () => {
    if (!file) { toast.error('Choose a CSV file first'); return; }
    setImporting(true);
    try {
      const lines = (await file.text()).replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.trim());
      if (lines.length < 2) throw new Error('The CSV has no requirement rows');
      const headers = parseCsvLine(lines[0]).map(value => value.toLowerCase().replace(/\s+/g, '_'));
      const index = (name: string) => headers.indexOf(name);
      if (index('school_name') < 0 || index('uniform_type') < 0 || index('colour') < 0) {
        throw new Error('Required columns: school_name, uniform_type, colour. specification is optional.');
      }

      const schoolByKey = new Map(schools.map(school => [schoolKey(school.name), school]));
      const payload: { school_id: string; uniform_type: string; colour: string; specification: string | null }[] = [];
      const unknown: string[] = [];
      lines.slice(1).forEach((line, rowIndex) => {
        const cells = parseCsvLine(line);
        const name = cells[index('school_name')] || '';
        const type = cells[index('uniform_type')] || '';
        const colour = cells[index('colour')] || '';
        const specification = index('specification') >= 0 ? cells[index('specification')] || '' : '';
        const school = schoolByKey.get(schoolKey(name));
        if (!school) { unknown.push(`Row ${rowIndex + 2}: ${name || '(blank school)'}`); return; }
        if (!type || !colour) { unknown.push(`Row ${rowIndex + 2}: missing uniform_type or colour`); return; }
        payload.push({ school_id: school.id, uniform_type: type, colour, specification: specification || null });
      });
      if (unknown.length) throw new Error(`Import stopped; correct these rows first: ${unknown.slice(0, 8).join('; ')}`);
      if (!payload.length) throw new Error('No valid requirement rows found');
      const { error } = await supabase.from('school_uniform_requirements' as any).upsert(payload, { onConflict: 'school_id,uniform_type,colour' });
      if (error) throw error;
      toast.success(`Imported/updated ${payload.length} school uniform requirements. No products were assigned.`);
      setFile(null);
      const input = document.getElementById('requirements-csv') as HTMLInputElement | null;
      if (input) input.value = '';
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'CSV import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <AdminLayout>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">School Uniform Requirements</h1>
          <p className="text-muted-foreground">Import what each school requires. This reference list never assigns or creates products automatically.</p>
        </div>
        <Card>
          <CardHeader><CardTitle>Bulk import requirements</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">CSV columns: school_name, uniform_type, colour, specification. School names must match an existing school; unmatched rows stop the import so nothing is attached to the wrong school.</p>
            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="outline" onClick={downloadTemplate}><Download className="mr-2 h-4 w-4" />Download template</Button>
            </div>
            <div className="space-y-2">
              <Label htmlFor="requirements-csv">Choose requirements CSV</Label>
              <Input id="requirements-csv" type="file" accept=".csv,text/csv" onChange={event => setFile(event.target.files?.[0] || null)} />
              {file && <p className="text-sm text-muted-foreground">{file.name}</p>}
            </div>
            <Button onClick={importCsv} disabled={!file || importing}>
              {importing ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Importing...</> : <><FileUp className="mr-2 h-4 w-4" />Import requirements</>}
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Saved requirements ({requirements.length})</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => void refresh()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
          </CardHeader>
          <CardContent>
            {loading ? <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div> : requirements.length === 0 ? <p className="text-sm text-muted-foreground">No requirements uploaded yet.</p> : (
              <div className="space-y-3">
                {requirements.map(item => (
                  <div key={item.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{item.school?.name || 'School'}</p>
                      <p className="text-sm">{item.uniform_type} · {item.colour}</p>
                      {item.specification && <p className="text-xs text-muted-foreground">{item.specification}</p>}
                    </div>
                    <Badge variant="outline">Requirement only</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
