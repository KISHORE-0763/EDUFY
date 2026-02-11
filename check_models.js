import { GoogleGenAI } from "@google/genai";
import fs from 'fs';

const apiKey = "AIzaSyAwzv8h2zBWMzKEArQ1JNC4YI8wWv8sj3c";
const ai = new GoogleGenAI({ apiKey });

async function listModels() {
    try {
        // The SDK might not expose listModels directly on the main instance easily in all versions,
        // but let's try the standard way or a raw request if needed.
        // Actually, for @google/genai (new SDK), it might be different.
        // Let's try to just generate content with a "safe" model or fetch via REST if SDK fails.

        // Using fetch for certainty to bypass SDK version quirks
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
        const data = await response.json();

        if (data.models) {
            console.log("Found " + data.models.length + " models. Testing availability...");

            for (const model of data.models) {
                // Filter for generation models
                if (!model.supportedGenerationMethods.includes("generateContent")) continue;

                const modelName = model.name.replace("models/", "");
                console.log(`\nTesting ${modelName}...`);

                try {
                    const testResp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ contents: [{ parts: [{ text: "Hi" }] }] })
                    });

                    if (testResp.ok) {
                        fs.writeFileSync('working_model.txt', modelName);
                        console.log("Written to working_model.txt");
                        process.exit(0);
                    } else {
                        console.log(`❌ FAILED: ${modelName} - Status: ${testResp.status} ${testResp.statusText}`);
                        const err = await testResp.json();
                        console.log("Error:", err.error?.message);
                    }
                } catch (e) {
                    console.log(`❌ ERROR: ${modelName}`, e.message);
                }
            }
        } else {
            console.error("No models found or error:", data);
        }
    } catch (error) {
        console.error("Error listing models:", error);
    }
}

listModels();
