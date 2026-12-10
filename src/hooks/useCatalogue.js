import { useEffect, useState } from 'react';
import {
  getProjects, getProject, getNews, getArticle, getUnits, getCareerPositions,
} from '../services/catalogue.js';

function useLoad(load, dependencies = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let active = true;
    Promise.resolve().then(load).then((result) => {
      if (active) setState({ data: result.data, error: result.error, loading: false });
    }).catch((error) => {
      if (active) setState({ data: null, error: { message: error.message }, loading: false });
    });
    return () => { active = false; };
  // Each exported hook supplies a fixed dependency list.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);
  return state;
}

export function useProjects() {
  return useLoad(getProjects, []);
}

export function useProject(slug) {
  return useLoad(() => getProject(slug), [slug]);
}

export function useNews() {
  return useLoad(getNews, []);
}

export function useArticle(slug) {
  return useLoad(() => getArticle(slug), [slug]);
}

export function useUnits() {
  return useLoad(getUnits, []);
}

export function useCareerPositions() {
  return useLoad(getCareerPositions, []);
}
