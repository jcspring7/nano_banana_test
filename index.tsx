import React, { useState, useMemo, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { GoogleGenAI, Modality } from "@google/genai";

// --- TYPES ---
interface Case {
  id: number;
  name: string;
  description: string;
  prompt: string;
  inputs: number;
  inputLabels: string[];
}

// --- DATA ---
const casesData: Record<string, Case[]> = {
  "Photo Retouching": [
    {
      id: 20,
      name: "Old Photo Colorization",
      description: "Restore and add color to old black and white photos.",
      prompt: "restore and colorize this photo.",
      inputs: 1,
      inputLabels: ["Old Photo"],
    },
    {
      id: 7,
      name: "Automatic Photo Editing",
      description: "Automatically enhance a boring or plain photo to make it more vibrant.",
      prompt: "This photo is very boring and plain. Enhance it! Increase the contrast, boost the colors, and improve the lighting to make it richer. You can crop and delete details that affect the composition.",
      inputs: 1,
      inputLabels: ["Photo to Enhance"],
    },
    {
      id: 50,
      name: "Image Outpainting",
      description: "Repair transparent checkerboard areas of an image to create a complete, coherent photo.",
      prompt: "Repair the checkerboard (transparent) parts of the image and restore a complete, coherent photo.",
      inputs: 1,
      inputLabels: ["Incomplete Image"],
    }
  ],
  "Creative Editing": [
    {
      id: 22,
      name: "Character Clothing Change",
      description: "Swap the clothes on a person with clothes from another image.",
      prompt: "Replace the person's clothing in the input image with the target clothing shown in the reference image. Keep the person's pose, facial expression, background, and overall realism unchanged. Make the new outfit look natural, well-fitted, and consistent with lighting and shadows. Do not alter the person's identity or the environment — only change the clothes.",
      inputs: 2,
      inputLabels: ["Person", "Clothing"],
    },
    {
      id: 49,
      name: "Extract Subject",
      description: "Extract a subject from an image and place it on a transparent background.",
      prompt: "extract the subject and put it on a transparent background",
      inputs: 1,
      inputLabels: ["Image with Subject"],
    },
     {
      id: 81,
      name: "Pirate Wanted Poster",
      description: "Recreate a photo into a pirate's wanted poster drawn on aged parchment.",
      prompt: "Using the original image, recreate a pirate's wanted poster drawn on parchment. Brown monochrome, with the texture of aged parchment. Retain the style and character design of the original image down to the smallest detail, and paste it large at the top of the wanted poster. A close-up of the face. Have the character wear a pirate hat. Write a random bounty amount at the bottom with a fictitious currency unit.",
      inputs: 1,
      inputLabels: ["Portrait Image"],
    },
  ],
  "Style Transfer": [
    {
      id: 45,
      name: "LEGO Minifigure",
      description: "Transform a person into a LEGO minifigure, complete with custom packaging.",
      prompt: "Transform the person in the photo into a LEGO minifigure packaging box style, presented in isometric perspective. Label the box with a creative title. Inside the box, display the LEGO minifigure based on the person in the photo, along with their essential items as LEGO accessories. Beside the box, also display the actual LEGO minifigure itself, unpackaged, rendered in a realistic and vivid style.",
      inputs: 1,
      inputLabels: ["Person's Photo"],
    },
    {
      id: 57,
      name: "Manga Style Conversion",
      description: "Convert a real photo into a black-and-white manga-style line drawing.",
      prompt: "Convert the input photo into a black-and-white manga-style line drawing.",
      inputs: 1,
      inputLabels: ["Photo"],
    },
  ],
  "Scene Manipulation": [
     {
      id: 2,
      name: "Generate View from Map",
      description: "Takes a map image with an arrow and generates the real-world view from that perspective.",
      prompt: "draw the real world view from the red circle in the direction of the arrow.",
      inputs: 1,
      inputLabels: ["Map with Arrow"],
    },
    {
      id: 61,
      name: "Floor Plan to 3D Render",
      description: "Convert a 2D residential floor plan into a photo-realistic 3D rendering.",
      prompt: "Convert this residential floor plan into an isometric, photo-realistic 3D rendering of the house.",
      inputs: 1,
      inputLabels: ["Floor Plan"],
    },
  ]
};

// --- API Helper ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const fileToGenerativePart = (file: File) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64Data = (reader.result as string).split(',')[1];
      resolve({
        inlineData: {
          mimeType: file.type,
          data: base64Data
        }
      });
    };
    reader.onerror = (error) => reject(error);
  });
};

// --- COMPONENTS ---
const App = () => {
  const [selectedCase, setSelectedCase] = useState<Case | null>(null);
  const [inputImages, setInputImages] = useState<(File|null)[]>([]);
  const [apiResult, setApiResult] = useState<{ images: string[]; text: string }>({ images: [], text: "" });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectCase = (caseItem: Case) => {
    setSelectedCase(caseItem);
    setInputImages(new Array(caseItem.inputs).fill(null));
    setApiResult({ images: [], text: "" });
    setError(null);
  };
  
  const handleFileChange = (index: number, file: File) => {
    if (file) {
      const newImages = [...inputImages];
      newImages[index] = file;
      setInputImages(newImages);
    }
  };
  
  const handleGenerate = async () => {
    if (!selectedCase || inputImages.some(img => img === null)) return;
    
    setIsLoading(true);
    setError(null);
    setApiResult({ images: [], text: "" });

    try {
      const imageParts = await Promise.all(inputImages.map(file => fileToGenerativePart(file!)));
      const textPart = { text: selectedCase.prompt };
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
        contents: { parts: [...imageParts, textPart] },
        config: {
          responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
      });

      const result: { images: string[]; text: string } = { images: [], text: "" };
      for (const part of response.candidates[0].content.parts) {
        if (part.text) {
          result.text += part.text;
        } else if (part.inlineData) {
          const imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          result.images.push(imageUrl);
        }
      }
      setApiResult(result);

    } catch (err: any) {
      console.error(err);
      setError(`An error occurred: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const isReadyToGenerate = useMemo(() => {
    return selectedCase && inputImages.every(img => img !== null);
  }, [selectedCase, inputImages]);

  return (
    <div className="main-container">
      <CaseListPanel selectedCase={selectedCase} onSelectCase={handleSelectCase} />
      <WorkspacePanel 
        selectedCase={selectedCase}
        inputImages={inputImages}
        onFileChange={handleFileChange}
        onGenerate={handleGenerate}
        isLoading={isLoading}
        isReadyToGenerate={isReadyToGenerate}
      />
      <ResultPanel result={apiResult} isLoading={isLoading} error={error} />
    </div>
  );
};

const CaseListPanel = ({ selectedCase, onSelectCase }: { selectedCase: Case | null, onSelectCase: (caseItem: Case) => void }) => (
  <div className="panel case-list-panel">
    <h2 className="app-title">Nano-Banana Studio</h2>
    {Object.entries(casesData).map(([category, cases]) => (
      <details key={category} open>
        <summary>{category}</summary>
        <ul>
          {cases.map((caseItem) => (
            <li key={caseItem.id}>
              <button 
                className={selectedCase?.id === caseItem.id ? 'active' : ''}
                onClick={() => onSelectCase(caseItem)}
              >
                {caseItem.name}
              </button>
            </li>
          ))}
        </ul>
      </details>
    ))}
  </div>
);

const WorkspacePanel = ({ selectedCase, inputImages, onFileChange, onGenerate, isLoading, isReadyToGenerate }: { selectedCase: Case | null, inputImages: (File | null)[], onFileChange: (index: number, file: File) => void, onGenerate: () => void, isLoading: boolean, isReadyToGenerate: boolean }) => {
    if (!selectedCase) {
        return (
            <div className="panel workspace-panel">
                <div className="result-panel-content">
                    <h2>Welcome to Nano-Banana Studio</h2>
                    <p>Please select a case from the list on the left to get started.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="panel workspace-panel">
            <h2>{selectedCase.name}</h2>
            <p>{selectedCase.description}</p>
            
            <h3>Inputs</h3>
            <div className="image-inputs-container">
                {[...Array(selectedCase.inputs)].map((_, index) => (
                    <ImageInput 
                        key={index}
                        index={index} 
                        file={inputImages[index]}
                        onFileChange={onFileChange}
                        label={selectedCase.inputLabels[index] || `Image ${index + 1}`}
                    />
                ))}
            </div>

            <h3>Prompt</h3>
            <div className="prompt-area">
                <textarea readOnly value={selectedCase.prompt}></textarea>
            </div>
            
            <button className="generate-button" onClick={onGenerate} disabled={!isReadyToGenerate || isLoading}>
                {isLoading ? 'Generating...' : 'Generate'}
            </button>
        </div>
    );
};

const ImageInput = ({ index, file, onFileChange, label }: { index: number, file: File | null, onFileChange: (index: number, file: File) => void, label: string }) => {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setPreview(null);
    }
  }, [file]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileChange(index, e.target.files[0]);
    }
  };

  return (
    <div>
      <label htmlFor={`file-input-${index}`} className="image-input-area">
        <p>{label}</p>
        <small>{file ? file.name : 'Click to upload or drag and drop'}</small>
        {preview && <img src={preview} alt="Preview" className="image-preview" />}
      </label>
      <input 
        id={`file-input-${index}`} 
        type="file" 
        accept="image/*"
        onChange={handleFileSelect}
      />
    </div>
  );
};


const ResultPanel = ({ result, isLoading, error }: { result: { images: string[], text: string }, isLoading: boolean, error: string | null }) => (
    <div className="panel result-panel">
        <h2>Result</h2>
        <div className="result-panel-content">
            {isLoading && (
                <div>
                    <div className="loader"></div>
                    <p>Unlocking creative potential...</p>
                </div>
            )}
            {error && <div className="error-message">{error}</div>}
            {!isLoading && !error && (
                <>
                    {result.images.length === 0 && !result.text && <p>Your generated output will appear here.</p>}
                    <div className="result-image-container">
                        {result.images.map((image, index) => (
                          <img key={index} src={image} alt={`Generated result ${index + 1}`} className="result-image" />
                        ))}
                    </div>
                    {result.text && <p className="result-text">{result.text}</p>}
                </>
            )}
        </div>
    </div>
);


// Fix: Use createRoot for React 18+ as ReactDOM.render is deprecated and causes errors.
const rootElement = document.getElementById("root");
if (rootElement) {
  const root = createRoot(rootElement);
  root.render(<App />);
}
