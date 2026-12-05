export const DOC_SECTIONS: { id: string; label: string }[] = [
  { id: 'spec', label: 'Specification' },
];

export const sectionLabel = (id: string): string => {
  return DOC_SECTIONS.find((s) => s.id === id)?.label ?? id;
};
