import { CityTemplate } from './templates/city.js';
import { ForestTemplate } from './templates/forest.js';
import { OceanTemplate } from './templates/ocean.js';
import { MountainTemplate } from './templates/mountain.js';
import { SpaceTemplate } from './templates/space.js';

export class TextTo3D {
    constructor(sceneManager) {
        this.scene = sceneManager;
        this.templates = {
            city: new CityTemplate(sceneManager),
            forest: new ForestTemplate(sceneManager),
            ocean: new OceanTemplate(sceneManager),
            mountain: new MountainTemplate(sceneManager),
            space: new SpaceTemplate(sceneManager)
        };

        this.keywords = {
            city: ['city', 'urban', 'building', 'skyscraper', 'downtown', 'street', 'neon', 'cyberpunk', 'metropolis', 'town', 'village'],
            forest: ['forest', 'tree', 'wood', 'jungle', 'garden', 'park', 'vegetation', 'green', 'nature', 'meadow'],
            ocean: ['ocean', 'sea', 'water', 'beach', 'island', 'tropical', 'coast', 'wave', 'lake', 'river', 'underwater'],
            mountain: ['mountain', 'hill', 'peak', 'cliff', 'canyon', 'valley', 'alpine', 'highland', 'volcano', 'snowy'],
            space: ['space', 'galaxy', 'planet', 'star', 'asteroid', 'cosmos', 'nebula', 'moon', 'orbit', 'alien', 'sci-fi', 'futuristic']
        };

        this.timeKeywords = {
            day: ['day', 'morning', 'noon', 'bright', 'sunny', 'daylight'],
            sunset: ['sunset', 'dusk', 'evening', 'golden hour', 'twilight', 'orange sky'],
            night: ['night', 'dark', 'midnight', 'moonlight', 'starry', 'nocturnal'],
            dawn: ['dawn', 'sunrise', 'early morning']
        };

        this.weatherKeywords = {
            clear: ['clear', 'sunny', 'bright', 'calm'],
            cloudy: ['cloudy', 'overcast', 'grey', 'gray'],
            rain: ['rain', 'rainy', 'storm', 'stormy', 'thunder'],
            foggy: ['fog', 'foggy', 'mist', 'misty', 'haze', 'hazy'],
            snow: ['snow', 'snowy', 'blizzard', 'winter', 'frozen', 'ice', 'icy']
        };

        this.styleKeywords = {
            futuristic: ['futuristic', 'future', 'neon', 'cyberpunk', 'tech', 'advanced', 'sci-fi'],
            modern: ['modern', 'contemporary', 'new'],
            ancient: ['ancient', 'old', 'ruins', 'medieval', 'historic']
        };

        this.apiKey = window.ANTHROPIC_API_KEY || '';
        this.apiProvider = 'anthropic';
        this.useAI = true;
    }

    setApiKey(key) {
        this.apiKey = key;
        localStorage.setItem('worldbuilder_api_key', key);
    }

    setApiProvider(provider) {
        this.apiProvider = provider;
        localStorage.setItem('worldbuilder_api_provider', provider);
    }

    setUseAI(enabled) {
        this.useAI = enabled;
    }

    async generate(prompt, options = {}) {
        if (this.useAI && this.apiKey) {
            return this.generateWithAI(prompt, options);
        }

        const parsed = this.parsePrompt(prompt);
        const templateName = options.template === 'auto' ? parsed.template : (options.template || parsed.template);
        const template = this.templates[templateName];

        if (!template) {
            this.templates.forest.generate(parsed.options);
            return;
        }

        const genOptions = {
            ...parsed.options,
            size: options.size || 'medium',
            density: options.density || parsed.options.density || 5
        };

        template.generate(genOptions);
    }

    async generateWithAI(prompt, options = {}) {
        const sceneDescription = await this.callAIAPI(prompt);

        if (!sceneDescription) {
            const parsed = this.parsePrompt(prompt);
            const templateName = options.template === 'auto' ? parsed.template : (options.template || parsed.template);
            const template = this.templates[templateName] || this.templates.forest;
            template.generate({ ...parsed.options, size: options.size || 'medium', density: options.density || 5 });
            return;
        }

        const genOptions = {
            template: sceneDescription.template || 'forest',
            timeOfDay: sceneDescription.timeOfDay || 'day',
            weather: sceneDescription.weather || 'clear',
            style: sceneDescription.style || 'modern',
            density: sceneDescription.density || options.density || 5,
            size: sceneDescription.size || options.size || 'medium',
            customColors: sceneDescription.colors || null,
            customObjects: sceneDescription.objects || [],
            mood: sceneDescription.mood || 'neutral',
            lighting: sceneDescription.lighting || null
        };

        const template = this.templates[genOptions.template];
        if (!template) {
            this.templates.forest.generate(genOptions);
            return;
        }

        template.generate(genOptions);

        if (genOptions.customObjects && genOptions.customObjects.length > 0) {
            this.addCustomObjects(genOptions.customObjects);
        }

        if (genOptions.lighting) {
            this.applyCustomLighting(genOptions.lighting);
        }
    }

    async callAIAPI(prompt) {
        const systemPrompt = `You are a 3D world scene designer. Given a text description, output a JSON object that describes the 3D scene parameters. Return ONLY valid JSON with no explanation.

The JSON must have these fields:
- "template": one of "city", "forest", "ocean", "mountain", "space"
- "timeOfDay": one of "day", "sunset", "night", "dawn"
- "weather": one of "clear", "cloudy", "rain", "foggy", "snow"
- "style": one of "futuristic", "modern", "ancient"
- "density": number from 1-10 (how many objects/elements)
- "size": one of "small", "medium", "large"
- "mood": one of "peaceful", "dramatic", "mysterious", "chaotic", "neutral"
- "colors": object with "primary" (hex string), "secondary" (hex string), "accent" (hex string) or null
- "lighting": object with "intensity" (0-2), "color" (hex string), "ambientIntensity" (0-1) or null
- "objects": array of objects with "type" (string), "count" (number), "scale" (number 0.5-3), "color" (hex string)

Example for "A mystical foggy forest at dawn with glowing mushrooms":
{
  "template": "forest",
  "timeOfDay": "dawn",
  "weather": "foggy",
  "style": "ancient",
  "density": 7,
  "size": "medium",
  "mood": "mysterious",
  "colors": {"primary": "#1a3d1a", "secondary": "#4a8b2e", "accent": "#00ff88"},
  "lighting": {"intensity": 0.4, "color": "#ffcc88", "ambientIntensity": 0.3},
  "objects": [{"type": "glowing_sphere", "count": 15, "scale": 0.3, "color": "#00ff88"}]
}`;

        try {
            let response;

            if (this.apiProvider === 'openai') {
                response = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.apiKey}`
                    },
                    body: JSON.stringify({
                        model: 'gpt-4o-mini',
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user', content: `Design a 3D scene for: "${prompt}"` }
                        ],
                        temperature: 0.7,
                        max_tokens: 500
                    })
                });
            } else if (this.apiProvider === 'anthropic') {
                response = await fetch('https://api.anthropic.com/v1/messages', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-api-key': this.apiKey,
                        'anthropic-version': '2023-06-01',
                        'anthropic-dangerous-direct-browser-access': 'true'
                    },
                    body: JSON.stringify({
                        model: 'claude-sonnet-4-6-20250514',
                        max_tokens: 500,
                        system: systemPrompt,
                        messages: [
                            { role: 'user', content: `Design a 3D scene for: "${prompt}"` }
                        ]
                    })
                });
            }

            if (!response || !response.ok) {
                console.warn('AI API call failed, falling back to local parsing');
                return null;
            }

            const data = await response.json();
            let content;

            if (this.apiProvider === 'openai') {
                content = data.choices[0].message.content;
            } else if (this.apiProvider === 'anthropic') {
                content = data.content[0].text;
            }

            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }

            return null;
        } catch (err) {
            console.warn('AI API error:', err.message);
            return null;
        }
    }

    addCustomObjects(objects) {
        const THREE = window.THREE || {};
        import('three').then((THREE) => {
            for (const obj of objects) {
                const count = Math.min(obj.count || 1, 50);
                const scale = obj.scale || 1;
                const color = obj.color ? parseInt(obj.color.replace('#', ''), 16) : 0xffffff;

                for (let i = 0; i < count; i++) {
                    let geometry;
                    switch (obj.type) {
                        case 'glowing_sphere':
                        case 'sphere':
                            geometry = new THREE.SphereGeometry(scale, 16, 16);
                            break;
                        case 'crystal':
                        case 'cone':
                            geometry = new THREE.ConeGeometry(scale * 0.5, scale * 2, 6);
                            break;
                        case 'cube':
                        case 'box':
                            geometry = new THREE.BoxGeometry(scale, scale, scale);
                            break;
                        case 'pillar':
                        case 'cylinder':
                            geometry = new THREE.CylinderGeometry(scale * 0.3, scale * 0.3, scale * 3, 8);
                            break;
                        case 'rock':
                            geometry = new THREE.DodecahedronGeometry(scale, 0);
                            break;
                        case 'ring':
                        case 'torus':
                            geometry = new THREE.TorusGeometry(scale, scale * 0.3, 8, 16);
                            break;
                        default:
                            geometry = new THREE.SphereGeometry(scale, 8, 8);
                    }

                    const isGlowing = obj.type.includes('glow') || obj.type.includes('light');
                    const material = new THREE.MeshStandardMaterial({
                        color: color,
                        emissive: isGlowing ? color : 0x000000,
                        emissiveIntensity: isGlowing ? 0.8 : 0,
                        roughness: isGlowing ? 0.3 : 0.7,
                        metalness: 0.2
                    });

                    const mesh = new THREE.Mesh(geometry, material);

                    const spread = 80;
                    mesh.position.set(
                        (Math.random() - 0.5) * spread,
                        Math.random() * scale * 2 + scale,
                        (Math.random() - 0.5) * spread
                    );
                    mesh.rotation.set(Math.random() * 0.5, Math.random() * Math.PI * 2, 0);

                    this.scene.addObject(mesh);

                    if (isGlowing) {
                        const light = new THREE.PointLight(color, 0.3, scale * 10);
                        light.position.copy(mesh.position);
                        this.scene.scene.add(light);
                    }
                }
            }
        });
    }

    applyCustomLighting(lighting) {
        if (lighting.intensity !== undefined) {
            this.scene.directionalLight.intensity = lighting.intensity;
        }
        if (lighting.color) {
            const color = parseInt(lighting.color.replace('#', ''), 16);
            this.scene.directionalLight.color.setHex(color);
        }
        if (lighting.ambientIntensity !== undefined) {
            this.scene.ambientLight.intensity = lighting.ambientIntensity;
        }
    }

    parsePrompt(prompt) {
        const lower = prompt.toLowerCase();

        const template = this.detectTemplate(lower);
        const timeOfDay = this.detectTimeOfDay(lower);
        const weather = this.detectWeather(lower);
        const style = this.detectStyle(lower);
        const density = this.detectDensity(lower);

        return {
            template,
            options: {
                timeOfDay,
                weather,
                style,
                density
            }
        };
    }

    detectTemplate(text) {
        let bestMatch = 'forest';
        let bestScore = 0;

        for (const [template, words] of Object.entries(this.keywords)) {
            let score = 0;
            for (const word of words) {
                if (text.includes(word)) {
                    score += word.length;
                }
            }
            if (score > bestScore) {
                bestScore = score;
                bestMatch = template;
            }
        }

        return bestMatch;
    }

    detectTimeOfDay(text) {
        for (const [time, words] of Object.entries(this.timeKeywords)) {
            for (const word of words) {
                if (text.includes(word)) return time;
            }
        }
        return 'day';
    }

    detectWeather(text) {
        for (const [weather, words] of Object.entries(this.weatherKeywords)) {
            for (const word of words) {
                if (text.includes(word)) return weather;
            }
        }
        return 'clear';
    }

    detectStyle(text) {
        for (const [style, words] of Object.entries(this.styleKeywords)) {
            for (const word of words) {
                if (text.includes(word)) return style;
            }
        }
        return 'modern';
    }

    detectDensity(text) {
        const denseWords = ['dense', 'thick', 'packed', 'crowded', 'many', 'lots', 'full', 'heavy'];
        const sparseWords = ['sparse', 'empty', 'few', 'minimal', 'bare', 'open', 'vast'];

        for (const word of denseWords) {
            if (text.includes(word)) return 8;
        }
        for (const word of sparseWords) {
            if (text.includes(word)) return 2;
        }
        return 5;
    }
}
