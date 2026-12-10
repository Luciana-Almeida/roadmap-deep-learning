import { RoadmapNode, RoadmapItemStatus } from '../types/roadmap';
import { Lesson, Subject } from '../types/study';

// Finds lessons in the user's schedule that match a roadmap node, by subject code and/or keyword.
export function getLinkedLessons(node: RoadmapNode, lessons: Lesson[], subjects: Subject[]): Lesson[] {
  const keywords = node.keywords.map((k) => k.toLowerCase());
  return lessons.filter((lesson) => {
    const subject = subjects.find((s) => s.id === lesson.subjectId);
    const subjectCodeMatches =
      node.suggestedSubjectCode &&
      subject?.code?.toUpperCase() === node.suggestedSubjectCode.toUpperCase();

    const text = `${lesson.title} ${lesson.specificTopic} ${lesson.bookReferences || ''}`.toLowerCase();
    const hasKeyword = keywords.some((kw) => text.includes(kw));

    return subjectCodeMatches || hasKeyword;
  });
}

// A node's status: manual override wins, else derived from its linked lessons' progress.
export function getNodeStatus(
  node: RoadmapNode,
  lessons: Lesson[],
  subjects: Subject[],
  roadmapProgress?: Record<string, RoadmapItemStatus>
): RoadmapItemStatus {
  if (roadmapProgress && roadmapProgress[node.id]) {
    return roadmapProgress[node.id];
  }

  const matchingLessons = getLinkedLessons(node, lessons, subjects);
  if (matchingLessons.length > 0) {
    const allDone = matchingLessons.every((l) => l.status === 'concluida');
    if (allDone) return 'completed';
    return 'in_progress';
  }

  return 'pending';
}
