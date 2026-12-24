import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { askOffice } from '~/services/officeService';

const queryKey = ['projects'];

export const useProjectsQuery = () =>
  useQuery({
    queryKey,
    queryFn: () => askOffice('listProjects', undefined),
  });

export const useProjectQuery = (path: string) =>
  useQuery({
    queryKey: ['project', path],
    queryFn: () => askOffice('projectDetail', { path }),
  });

export const useAddProject = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => askOffice('addProject', undefined),
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
};

export const useTrustProject = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (path: string) => askOffice('trustProject', { path }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['project'] }),
        client.invalidateQueries({ queryKey }),
      ]),
  });
};

export const useRemoveProject = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (path: string) => askOffice('removeProject', { path }),
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
};
