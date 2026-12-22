import { shaders } from './shaders.js';

const canvas = document.getElementById('canvas');
const hud = document.getElementById('hud');
const fpsDisplay = document.getElementById('fps');
const msDisplay = document.getElementById('ms');
const altitudeDisplay = document.getElementById('altitude');
const coordsDisplay = document.getElementById('coords');

let adapter;
let device;
let context;
let swapChainFormat;
let renderPipeline;
let depthTexture;
let tMapTexture;
let noiseTexture;
let frameCount = 0;
let lastTime = performance.now();
let fps = 0;
let ms = 0;

const g = {
    viewProj: mat4.create(),
    cameraPos: vec3.fromValues(0, 1000, 0),
    lightDir: vec3.fromValues(0, -1, 0),
    lightColor: vec3.fromValues(1, 1, 1),
    time: 0,
};

const uniforms = new Float32Array(28);
uniforms.set(g.viewProj, 0);
uniforms.set(g.cameraPos, 16);
uniforms.set(g.lightDir, 20);
uniforms.set(g.lightColor, 24);
uniforms[28] = g.time;

const bindGroupLayout = device.createBindGroupLayout({
    entries: [
        { binding: 0, visibility: GPUShaderStage.ALL, buffer: { type: 'uniform-buffer' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { format: 'rgba16float' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { format: 'r32float' } },
    ],
});

const pipelineLayout = device.createPipelineLayout({
    bindGroupLayouts: [bindGroupLayout],
});

const createShaderModule = (code) => device.createShaderModule({ code });

const createRenderPipeline = (shaderCode) => {
    return device.createRenderPipeline({
        layout: pipelineLayout,
        vertex: {
            module: createShaderModule(shaderCode),
            entryPoint: 'vs_sky',
            buffers: [],
        },
        fragment: {
            module: createShaderModule(shaderCode),
            entryPoint: 'fs_sky',
            targets: [{ format: swapChainFormat }],
        },
        primitive: {
            topology: 'triangle-list',
        },
        depthStencil: {
            depthWriteEnabled: true,
            depthCompare: 'less',
            format: 'depth32float',
        },
    });
};

const createDepthTexture = () => {
    return device.createTexture({
        size: [canvas.width, canvas.height, 1],
        format: 'depth32float',
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
};

const createTMapTexture = (data) => {
    return device.createTexture({
        size: [data.width, data.height, 1],
        format: 'rgba16float',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
};

const createNoiseTexture = (data) => {
    return device.createTexture({
        size: [data.width, data.height, 1],
        format: 'r32float',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
};

const createBindGroup = () => {
    return device.createBindGroup({
        layout: bindGroupLayout,
        entries: [
            { binding: 0, resource: { buffer: device.createBuffer({ size: uniforms.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }) } },
            { binding: 1, resource: tMapTexture.createView() },
            { binding: 2, resource: noiseTexture.createView() },
        ],
    });
};

const updateUniforms = () => {
    uniforms.set(g.viewProj, 0);
    uniforms.set(g.cameraPos, 16);
    uniforms.set(g.lightDir, 20);
    uniforms.set(g.lightColor, 24);
    uniforms[28] = g.time;
    device.queue.writeBuffer(bindGroup.getBuffer(0), 0, uniforms);
};

const render = () => {
    const commandEncoder = device.createCommandEncoder();
    const textureView = context.getCurrentTexture().createView();
    const renderPassDescriptor = {
        colorAttachments: [{
            view: textureView,
            resolveTarget: undefined,
            loadValue: { r: 0.0, g: 0.0, b: 0.0, a: 1.0 },
            storeOp: 'store',
        }],
        depthStencilAttachment: {
            view: depthTexture.createView(),
            depthLoadValue: 1.0,
            depthStoreOp: 'store',
            stencilLoadValue: 0,
            stencilStoreOp: 'store',
        },
    };

    const passEncoder = commandEncoder.beginRenderPass(renderPassDescriptor);
    passEncoder.setPipeline(renderPipeline);
    passEncoder.setBindGroup(0, bindGroup);
    passEncoder.draw(3, 1, 0, 0);
    passEncoder.endPass();

    device.queue.submit([commandEncoder.finish()]);
    frameCount++;
    const now = performance.now();
    const deltaTime = now - lastTime;
    if (deltaTime >= 1000) {
        fps = frameCount;
        ms = deltaTime / frameCount;
        fpsDisplay.textContent = fps;
        msDisplay.textContent = ms.toFixed(2);
        frameCount = 0;
        lastTime = now;
    }
};

const initWebGPU = async () => {
    if (!navigator.gpu) {
        alert('WebGPU not supported');
        return;
    }

    adapter = await navigator.gpu.requestAdapter();
    device = await adapter.requestDevice();
    context = canvas.getContext('webgpu');
    swapChainFormat = navigator.gpu.getPreferredCanvasFormat();
    context.configure({
        device: device,
        format: swapChainFormat,
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });

    depthTexture = createDepthTexture();
    tMapTexture = createTMapTexture({ width: 1024, height: 1024 }); // Placeholder, replace with actual data from world.js
    noiseTexture = createNoiseTexture({ width: 1024, height: 1024 }); // Placeholder, replace with actual data from world.js

    renderPipeline = createRenderPipeline(shaders.W_SKY);
    bindGroup = createBindGroup();

    requestAnimationFrame(render);
};

const handleInput = (event) => {
    // Placeholder for input handling, replace with actual logic
};

document.addEventListener('keydown', handleInput);
document.addEventListener('keyup', handleInput);
document.addEventListener('mousemove', handleInput);
document.addEventListener('mousedown', handleInput);
document.addEventListener('mouseup', handleInput);

initWebGPU();