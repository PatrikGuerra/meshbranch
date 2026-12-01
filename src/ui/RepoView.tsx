import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type * as THREE from 'three';
import { buildHash, splitRefPath, type Route } from '../app/route';
import { download, getDefaultBranch, getTree, GitHubError, listBranches, onRateLimit, rawUrl, resolveCommit, type RateLimit, type Tree } from '../github/client';
import { getBlob, putBlob } from '../github/blobCache';
import { rateNotice } from '../github/limit';
import { FORMAT_LABEL, formatOf, isLfsPointer } from '../importers/formats';
import { loadModel, stepReading, stopStepReader } from '../importers/load';
import { buildParts, visibility, type PartNode, type Parts } from '../viewer/parts';
import type { ModelStats, Projection, SceneView, View } from '../viewer/scene';
import { FileTree, TypeBadge } from './FileTree';
import { Icon, REPO_URL } from './icons';
import { ModelTree } from './ModelTree';
import { PartPanel } from './PartPanel';
import { ViewToolbar, type Display } from './ViewToolbar';
import { MeasurePanel } from './MeasurePanel';
import { MeasureTool, estimatedFaces, faceRanges, type Entity, type MeasureState } from 'three-cad-measure';
import { useStoredFlag } from './useStoredFlag';
import { Viewer } from './Viewer';

type RepoRoute = Extract<Route, { kind: 'repo' }>;
type RepoState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; ref: string; sha: string; tree: Tree; isDefault: boolean };
type FileState =
  | { status: 'none' } | { status: 'loading'; step: string; progress?: number; since?: number } | { status: 'error'; message: string }
  | { status: 'big'; size: number } | { status: 'lfs' } | { status: 'ready'; stats: ModelStats; parts: Parts };

const BIG_FILE = 50 * 1024 * 1024; // ask before opening files larger than this
const EMPTY_LIST_LIMIT = 100;
const mb = (n: number) => n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
const time = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function joinPath(dir: string, rel: string): string {
  const out: string[] = [];
  for (const p of (dir + rel).split('/')) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); }
  return out.join('/');
}

export function RepoView({ route, navigate, dark, onToggleTheme, onHome }: {
  route: RepoRoute; navigate: (r: Route, isFile?: boolean) => void; dark: boolean; onToggleTheme: () => void; onHome: () => void;
}) {
  const { owner, repo, rest } = route;
  const [state, setState] = useState<RepoState>({ status: 'loading' });
  const [target, setTarget] = useState(''); // file or folder path inside the ref
  const stateRef = useRef(state);
  stateRef.current = state;
  const [file, setFile] = useState<FileState>({ status: 'none' });
  const [view, setView] = useState<SceneView | null>(null);
  const [rate, setRate] = useState<RateLimit | null>(null);
  const [allowBig, setAllowBig] = useState<Set<string>>(new Set());
  const [modes, setModes] = useState({ edges: true, wire: false, grid: true });
  const [toast, setToast] = useState('');
  const [selected, setSelected] = useState<PartNode | null>(null);
  const [, bump] = useReducer((n: number) => n + 1, 0); // re-render after changing the 3D scene in place
  const [filesClosed, toggleFiles] = useStoredFlag('meshbranch-files-closed', false);
  const [modelClosed, toggleModel] = useStoredFlag('meshbranch-model-closed', false);
  const [propsClosed, toggleProps] = useStoredFlag('meshbranch-props-closed', false);
  const onView = useCallback((v: SceneView | null) => setView(v), []);

  useEffect(() => onRateLimit(setRate), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);

  // The URL holds "<ref>/<path>" like GitHub. Moving inside the loaded ref costs nothing; a new ref costs
  // 0-1 call for the branch list (only when the ref could hold a slash), 1 for the commit SHA and 0-1 for the tree.
  useEffect(() => {
    const cur = stateRef.current;
    if (cur.status === 'ready') {
      if (!rest && cur.isDefault) { setTarget(''); return; }
      // Git forbids a branch "a" next to a branch "a/b", so a prefix match is always the loaded branch.
      if (rest && (rest === cur.ref || rest.startsWith(cur.ref + '/'))) { setTarget(rest.slice(cur.ref.length + 1)); return; }
    }
    let live = true;
    setState({ status: 'loading' });
    setTarget('');
    (async () => {
      let ref: string, p = '';
      if (!rest) ref = await getDefaultBranch(owner, repo);
      else if (!rest.includes('/') || /^[0-9a-f]{40}\//i.test(rest)) ({ ref, path: p } = splitRefPath(rest, new Set()));
      else ({ ref, path: p } = splitRefPath(rest, new Set((await listBranches(owner, repo)).keys())));
      const sha = await resolveCommit(owner, repo, ref).catch((e: unknown) => {
        throw e instanceof GitHubError && e.status === 404 ? new GitHubError(`No branch or commit named “${ref}” in ${owner}/${repo}.`, 404) : e;
      });
      const tree = await getTree(owner, repo, sha);
      if (live) { setState({ status: 'ready', ref, sha, tree, isDefault: !rest }); setTarget(p); }
    })().catch((e: Error) => { if (live) setState({ status: 'error', message: e.message }); });
    return () => { live = false; };
  }, [owner, repo, rest]);

  const ready = state.status === 'ready' ? state : null;
  const entry = ready && target ? ready.tree.entries.find(e => e.path === target) : undefined;
  const path = entry?.type === 'blob' ? target : '';
  const dir = entry?.type === 'tree' ? target : '';
  useEffect(() => {
    document.title = `${path ? `${path.split('/').pop()} · ` : ''}${owner}/${repo}${ready ? ` @ ${ready.ref}` : ''} · MeshBranch`;
  }, [path, owner, repo, ready]);

  // Keep the address bar canonical: blob/ for files, tree/ for branches and folders.
  useEffect(() => {
    if (!ready || !rest) return;
    const canonical = buildHash({ kind: 'repo', owner, repo, rest: target ? `${ready.ref}/${target}` : ready.ref }, !!path);
    if (decodeURIComponent(location.hash) !== decodeURIComponent(canonical)) history.replaceState(null, '', canonical);
  }, [ready, rest, target, path, owner, repo]);

  // Open the file. Files come from raw.githubusercontent.com, pinned to the commit SHA.
  useEffect(() => {
    if (state.status !== 'ready' || !view) return;
    setSelected(null);
    const entry = target ? state.tree.entries.find(e => e.path === target) : undefined;
    if (!target || entry?.type === 'tree') { view.setModel(null); setFile({ status: 'none' }); return; }
    const path = target;
    const format = formatOf(path);
    if (!entry || !format) { view.setModel(null); setFile({ status: 'error', message: entry ? 'This file type cannot be previewed.' : 'This file or folder is not on this branch.' }); return; }
    if ((entry.size ?? 0) > BIG_FILE && !allowBig.has(path)) { view.setModel(null); setFile({ status: 'big', size: entry.size! }); return; }

    const ac = new AbortController();
    const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';
    const name = path.slice(dir.length);
    (async () => {
      let shown = -1;
      // Content with the same blob SHA was opened before (any branch): read it from this browser, no download.
      let buf = await getBlob(entry.sha);
      if (ac.signal.aborted) return;
      if (!buf) {
        setFile({ status: 'loading', step: `Downloading ${name}`, progress: 0 });
        buf = await download(rawUrl(owner, repo, state.sha, path), entry.size ?? 0, p => {
          const pct = Math.floor(p * 100);
          if (pct !== shown) { shown = pct; setFile({ status: 'loading', step: `Downloading ${name}`, progress: p }); }
        }, ac.signal);
        if (!isLfsPointer(buf)) await putBlob(entry.sha, buf);
      }
      if (isLfsPointer(buf)) { view.setModel(null); setFile({ status: 'lfs' }); return; }
      setFile({ status: 'loading', step: format === 'step' ? 'Reading STEP with OpenCascade…' : `Reading ${FORMAT_LABEL[format]}…`, since: format === 'step' ? Date.now() : undefined });
      const obj = await loadModel(format, buf, {
        name,
        resourceUrl: rawUrl(owner, repo, state.sha, dir),
        fetchText: async rel => {
          const p = joinPath(dir, rel);
          const sib = state.tree.entries.find(e => e.path === p && e.type === 'blob');
          if (!sib) return null;
          const hit = await getBlob(sib.sha);
          if (hit) return new TextDecoder().decode(hit);
          const r = await fetch(rawUrl(owner, repo, state.sha, p), { signal: ac.signal });
          if (!r.ok) return null;
          const b = await r.arrayBuffer();
          await putBlob(sib.sha, b);
          return new TextDecoder().decode(b);
        },
      });
      if (ac.signal.aborted) return;
      view.setModel(obj);
      setModes(m => ({ ...m, edges: view.edges }));
      setSelected(null);
      setFile({ status: 'ready', stats: view.stats(), parts: buildParts(obj) });
    })().catch((e: Error) => {
      if (ac.signal.aborted) return;
      view.setModel(null);
      setFile({ status: 'error', message: e.message || 'This file could not be opened.' });
    });
    return () => { ac.abort(); if (format === 'step' && stepReading()) stopStepReader(); };
  }, [state, view, target, owner, repo, allowBig]);

  useEffect(() => {
    if (!view) return;
    Object.assign(view, { edges: modes.edges, wire: modes.wire, gridOn: modes.grid });
    view.applyModes();
    bump(); // the part panel shows the mode now on screen
  }, [view, modes]);

  // ----- Parts: visibility, isolate, selection in both directions -----
  const parts = file.status === 'ready' ? file.parts : null;
  const setShown = (meshes: THREE.Mesh[], v: boolean) => { meshes.forEach(m => { m.visible = v; }); view?.touch(); bump(); };
  const toggle = (n: PartNode) => setShown(n.meshes, visibility(n) === 'off');
  const isolate = (n: PartNode) => {
    if (!parts) return;
    setShown(parts.root.meshes, false); setShown(n.meshes, true); setSelected(n);
    setToast(`Isolated “${n.name}” · Show all to bring back the rest`);
  };
  const isolateRef = useRef(isolate);
  isolateRef.current = isolate;
  useEffect(() => { view?.setHighlight(selected?.meshes ?? []); }, [view, selected]);
  const [measuring, setMeasuring] = useState(false);
  useEffect(() => {
    if (!view || measuring) return; // measure clicks must not select parts
    view.onPick = (mesh, double) => {
      const n = mesh ? parts?.byMesh.get(mesh) ?? null : null;
      if (double && n) isolateRef.current(n); else setSelected(n);
    };
    return () => { view.onPick = null; };
  }, [view, parts, measuring]);

  // Solid, solid with edges or wireframe for the whole model; drops the per-part view modes.
  const setDisplay = (d: Display) => { view?.clearPartModes(); setModes(m => ({ ...m, edges: d === 'edges', wire: d === 'wire' })); };
  // Perspective or orthographic camera; kept across files in this browser.
  const [projection, setProjection] = useState<Projection>(() => localStorage.getItem('meshbranch-projection') === 'ortho' ? 'ortho' : 'persp');
  const setProj = (p: Projection) => { setProjection(p); try { localStorage.setItem('meshbranch-projection', p); } catch { /* this visit only */ } };
  useEffect(() => { view?.setProjection(projection); }, [view, projection]);

  // ----- Measure mode (docs/MEASURE.md) -----
  const [mstate, setMstate] = useState<MeasureState | null>(null);
  const tool = useRef<MeasureTool | null>(null);
  const ink = dark ? 0xe7e9ee : 0x111827;
  useEffect(() => {
    if (!measuring || !view || !parts) return;
    const t = tool.current = new MeasureTool({
      scene: view.threeScene, camera: () => view.cam, domElement: view.canvas, meshes: () => view.modelMeshes(),
      faceSources: [faceRanges(m => m.userData.brepFaces as Int32Array | undefined), estimatedFaces],
      requestRender: () => view.touch(), ink,
    });
    t.addEventListener('change', e => setMstate({ ...e.state }));
    t.enabled = true;
    const off = view.onAfterRender(() => t.render());
    setMstate({ ...t.state });
    return () => { off(); t.dispose(); tool.current = null; setMstate(null); };
  }, [measuring, view, parts]); // eslint-disable-line react-hooks/exhaustive-deps -- ink is applied below
  useEffect(() => { tool.current?.setInk(ink); }, [ink]);
  const partName = (e: Entity) => parts?.byMesh.get(e.mesh)?.name;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input, textarea')) return;
      if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) view?.fit('fit');
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'm') setMeasuring(m => !m);
      if (k === 'e') setDisplay('edges');
      if (k === 'w') setDisplay('wire');
      if (k === 'g') setModes(m => ({ ...m, grid: !m.grid }));
      if (e.key === '5') setProj(view?.projection === 'ortho' ? 'persp' : 'ortho');
      const v = ({ '0': 'iso', '7': 'top', '1': 'front', '3': 'right' } as Record<string, View>)[e.key];
      if (v) view?.fit(v);
      if (e.key === 'Escape') {
        setSelected(null);
        const t = tool.current;
        if (t) { if (t.state.a || t.state.b) t.clear(); else setMeasuring(false); }
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [view]);

  const open = (p: string) => { if (ready) navigate({ kind: 'repo', owner, repo, rest: `${ready.ref}/${p}` }, true); };
  const models = useMemo(() => state.status === 'ready'
    ? state.tree.entries.filter(e => e.type === 'blob' && formatOf(e.path) && (!dir || e.path.startsWith(dir + '/'))).map(e => e.path).sort() : [], [state, dir]);
  const copyLink = () => navigator.clipboard.writeText(location.href).then(() => setToast('Link copied'), () => setToast(location.href));
  const fmt = path ? formatOf(path) : null;
  const ghUrl = `https://github.com/${owner}/${repo}` + (ready
    ? `/${path ? 'blob' : 'tree'}/${[ready.ref, target].filter(Boolean).join('/').split('/').map(encodeURIComponent).join('/')}` : '');

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand brand-link" onClick={onHome} title="Home"><Icon name="logo" />MeshBranch</button>
        <nav className="crumbs" aria-label="Repository">
          <Icon name="repo" /><span>{owner}</span><span>/</span><strong>{repo}</strong>
        </nav>
        {ready && <span className="ref" title={`Commit ${ready.sha}`}><Icon name="branch" /><span className="mono">{ready.ref}</span><span className="sha mono">{ready.sha.slice(0, 7)}</span></span>}
        <div className="spacer" />
        <a className="icon-btn" href={REPO_URL} target="_blank" rel="noopener" title="MeshBranch on GitHub" aria-label="MeshBranch on GitHub"><Icon name="github" /></a>
        <button className="icon-btn" onClick={onToggleTheme} title={dark ? 'Light theme' : 'Dark theme'} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}><Icon name={dark ? 'sun' : 'moon'} /></button>
        <button className="btn" onClick={copyLink}><Icon name="link" />Copy link</button>
      </header>

      {ready?.tree.truncated && <div className="banner"><Icon name="warn" /><span className="grow">This repository is very large. GitHub returned only part of its file list, so some files are missing.</span></div>}
      {(() => { const n = rateNotice(rate); return n && <div className={`banner ${n.level === 'out' ? 'banner-out' : ''}`} role="status"><Icon name="warn" /><span className="grow">{n.text}</span></div>; })()}
      <main className={`layout ${filesClosed ? 'files-closed' : ''} ${modelClosed ? 'model-closed' : ''}`}>
        <aside className="sidebar left" aria-label="Repository files">
          {filesClosed
            ? <button className="rail" onClick={toggleFiles} title="Show files" aria-label="Show files"><Icon name="panel" /><span>Files</span></button>
            : ready ? <FileTree key={ready.sha} entries={ready.tree.entries} selected={path} reveal={target} onOpen={open} onCollapse={toggleFiles} />
            : <div className="tree-empty">{state.status === 'loading' ? 'Loading files…' : ''}</div>}
        </aside>

        <section className="stage">
          <div className="stage-head">
            <div className="path">
              {path ? <>
                <TypeBadge format={fmt} name={path} />
                {path.split('/').slice(0, -1).map((s, i) => <span key={i} className="seg">{s} /</span>)}
                <strong>{path.split('/').pop()}</strong>
                <a className="btn ghost small" href={ghUrl} target="_blank" rel="noopener">View on GitHub</a>
              </> : <>{dir && <><Icon name="folder" />{dir.split('/').map((s, i) => <span key={i} className="seg">{s} /</span>)}</>}<span className="seg">No file selected</span></>}
            </div>
            <ViewToolbar disabled={!parts} measuring={measuring} display={modes.wire ? 'wire' : modes.edges ? 'edges' : 'solid'} grid={modes.grid}
              projection={projection} onProjection={setProj}
              onView={v => view?.fit(v)} onMeasure={() => setMeasuring(m => !m)} onDisplay={setDisplay} onGrid={() => setModes(m => ({ ...m, grid: !m.grid }))} />
          </div>
          <Viewer dark={dark} onView={onView}>
            {state.status === 'loading' && <div className="overlay"><div className="loader"><span className="spin" />Loading {owner}/{repo}…</div></div>}
            {state.status === 'error' && <div className="overlay"><div className="card"><h2>Could not open {owner}/{repo}</h2><p>{state.message}</p><button className="btn primary" onClick={onHome}>Back to home</button></div></div>}
            {ready && file.status === 'none' && (
              <div className="overlay"><div className="card list-card">
                <header><h2>{models.length ? 'Select a 3D file' : 'No 3D files here'}</h2>
                  <p>{models.length ? <>{models.length.toLocaleString('en-US')} models {dir && <>in <span className="mono">{dir}</span> </>}on <span className="mono">{ready.ref}</span>. Pick one here or in the file tree.</> : <>{dir ? 'This folder' : 'This branch'} has no STEP, STL or OBJ files.</>}</p></header>
                {models.length > 0 && <div className="card-list">
                  {models.slice(0, EMPTY_LIST_LIMIT).map(p => <button key={p} className="row" onClick={() => open(p)}><TypeBadge format={formatOf(p)} name={p} /><span className="name mono">{p}</span></button>)}
                  {models.length > EMPTY_LIST_LIMIT && <div className="tree-empty">and {(models.length - EMPTY_LIST_LIMIT).toLocaleString('en-US')} more in the file tree</div>}
                </div>}
              </div></div>
            )}
            {file.status === 'loading' && <div className="overlay dim"><div className="loader"><span className="spin" />{file.step}{file.progress !== undefined && <span className="pct">{Math.round(file.progress * 100)}%</span>}{file.since && <><Elapsed since={file.since} /><button className="btn small" onClick={() => stopStepReader('Reading was stopped. Big or complex STEP files can take several minutes.')}>Cancel</button></>}</div></div>}
            {file.status === 'error' && <div className="overlay"><div className="card"><h2>Could not open this file</h2><p>{file.message}</p><a className="btn" href={ghUrl} target="_blank" rel="noopener">View on GitHub</a></div></div>}
            {file.status === 'lfs' && <div className="overlay"><div className="card"><h2>Stored with Git LFS</h2><p>This file lives in Git Large File Storage. MeshBranch cannot open LFS files yet.</p><a className="btn" href={ghUrl} target="_blank" rel="noopener">Open on GitHub</a></div></div>}
            {file.status === 'big' && path && <div className="overlay"><div className="card"><h2>Large file: {mb(file.size)}</h2><p>Opening it may use a lot of memory and take a while.</p><button className="btn primary" onClick={() => setAllowBig(s => new Set(s).add(path))}>Open anyway</button></div></div>}
            {mstate && <MeasurePanel state={mstate} partName={partName} onFocus={i => tool.current?.setFocus(i)} onClear={() => tool.current?.clear()} onClose={() => setMeasuring(false)} />}
          </Viewer>
        </section>

        <aside className="sidebar right" aria-label="Model">
          {modelClosed
            ? <button className="rail" onClick={toggleModel} title="Show model" aria-label="Show model"><Icon name="panel" /><span>Model</span></button>
            : <>
          <div className="model-wrap">
            <div className="panel-head has-toggle">
              <button className="panel-toggle" onClick={toggleModel} title="Hide model" aria-label="Hide model">Model</button>
              <span className="actions">
                {parts && <>
                  <button className="link-btn" onClick={() => setShown(parts.root.meshes, true)}>Show all</button>
                  <button className="link-btn" onClick={() => setShown(parts.root.meshes, false)}>Hide all</button>
                </>}
              </span>
              <span className="head-icon"><Icon name="panel" /></span>
            </div>
            {parts ? <ModelTree key={path} parts={parts} selected={selected} onSelect={setSelected} onToggle={toggle} onIsolate={isolate} />
              : <div className="tree-empty">{file.status === 'loading' ? 'Reading parts…' : 'Open a file to see its parts.'}</div>}
          </div>
          {parts && view && <>
            <div className="panel-head has-toggle">
              <button className="panel-toggle" aria-expanded={!propsClosed} onClick={toggleProps} title={propsClosed ? 'Show properties' : 'Hide properties'}>
                <span className={`tw ${propsClosed ? '' : 'open'}`}><Icon name="chev" /></span>{selected ? 'Part' : 'Properties'}
              </button>
              {selected && <span className="actions"><button className="link-btn" onClick={() => setSelected(null)}>Clear</button></span>}
            </div>
            {!propsClosed && <PartPanel view={view} parts={parts} selected={selected} format={fmt ? FORMAT_LABEL[fmt] : ''} size={mb(entry?.size ?? 0)} onChange={bump} />}
          </>}
          </>}
        </aside>
      </main>

      <footer className="statusbar">
        <span title="GitHub allows 60 API requests per hour per IP without sign-in. File downloads do not count.">
          <span className={`dotc ${rate && rate.remaining < 10 ? 'low' : ''}`} />api.github.com · {rate ? `${rate.remaining} / ${rate.limit} requests left · resets ${time(rate.reset)}` : 'no API requests this visit (answered from cache)'}
        </span>
        {file.status === 'ready' && <span className="r">{parts!.leaves.filter(l => visibility(l) !== 'off').length.toLocaleString('en-US')} / {parts!.leaves.length.toLocaleString('en-US')} {parts!.leaves.length === 1 ? 'part' : 'parts'} visible · {Math.round(file.stats.triangles).toLocaleString('en-US')} {Math.round(file.stats.triangles) === 1 ? 'triangle' : 'triangles'} · {file.stats.size.x.toFixed(1)} × {file.stats.size.y.toFixed(1)} × {file.stats.size.z.toFixed(1)} mm</span>}
      </footer>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

// Seconds since a long step started, so a slow STEP read still looks alive.
function Elapsed({ since }: { since: number }) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { const t = setInterval(tick, 1000); return () => clearInterval(t); }, []);
  return <span className="pct">{Math.floor((Date.now() - since) / 1000)} s</span>;
}
