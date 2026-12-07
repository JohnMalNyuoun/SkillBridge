const previewCourses = [
  {
    id: 'preview-online',
    title: 'Sample online learning course',
    category: 'technology',
    deliveryMode: 'online',
    location: 'Remote',
    description: 'Example catalogue content for interface review. This is not a live opportunity.'
  },
  {
    id: 'preview-in-person',
    title: 'Sample in-person learning course',
    category: 'vocational',
    deliveryMode: 'in_person',
    location: 'Location not set',
    description: 'Example catalogue content for interface review. This is not a live opportunity.'
  },
  {
    id: 'preview-hybrid',
    title: 'Sample hybrid learning course',
    category: 'business',
    deliveryMode: 'hybrid',
    location: 'Location not set',
    description: 'Example catalogue content for interface review. This is not a live opportunity.'
  }
];

export const getPreviewCourses = async () => previewCourses.map((course) => ({ ...course }));

export const getPreviewCourse = async (courseId) => {
  const course = previewCourses.find((item) => item.id === courseId);
  return course ? { ...course } : null;
};

export const previewContactRequest = async () => ({
  sent: false,
  message: 'Preview only: this message was not sent or stored.'
});
