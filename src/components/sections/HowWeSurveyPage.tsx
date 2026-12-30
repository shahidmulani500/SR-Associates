import React from 'react';
import { SurveyingProcessSection } from './SurveyingProcessSection';
import { AssignedSectionGallery } from '../gallery/AssignedSectionGallery';

export const HowWeSurveyPage: React.FC = () => {
  return (
    <div className="bg-[#FFF9F2] dark:bg-[#000000] min-h-[75vh] transition-colors duration-200">
      <SurveyingProcessSection standalone />
      <AssignedSectionGallery
        section="working_process"
        eyebrow="Field Process"
        heading="Field Process Photographs"
      />
    </div>
  );
};

