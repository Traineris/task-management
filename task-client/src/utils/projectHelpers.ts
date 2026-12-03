import type { Project, User } from '../types';

/**
 * Returns unique project members with the project lead first (deduplicated by _id).
 */
export const getUniqueProjectMembers = (
  project?: Pick<Project, 'leadId' | 'members'> | null
): User[] => {
  if (!project) return [];
  const seen = new Set<string>();
  const result: User[] = [];

  const candidates = [
    ...(project.leadId ? [project.leadId] : []),
    ...(project.members || []),
  ];

  for (const member of candidates) {
    if (member?._id && !seen.has(member._id)) {
      seen.add(member._id);
      result.push(member);
    }
  }

  return result;
};
