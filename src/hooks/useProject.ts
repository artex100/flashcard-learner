import { useEffect, useState } from 'react';
import type { Project } from '@shared/types';
import { api, ApiError } from '../api/client';

/** Loads one project by id. `status` distinguishes loading / missing / error. */
export function useProject(id: string | undefined) {
  const [project, setProject] = useState<Project | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  useEffect(() => {
    if (!id) return;
    let alive = true;
    setStatus('loading');
    api
      .getProject(id)
      .then((p) => {
        if (!alive) return;
        setProject(p);
        setStatus('ready');
      })
      .catch((err) => {
        if (!alive) return;
        setStatus(err instanceof ApiError && err.status === 404 ? 'missing' : 'error');
      });
    return () => {
      alive = false;
    };
  }, [id]);
  return { project, setProject, status };
}
