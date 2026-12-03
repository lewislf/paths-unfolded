import * as THREE from 'three';

/* ---------- cena e câmera ---------- */
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x0c0c0c);
renderer.outputColorSpace=THREE.LinearSRGBColorSpace;   // tinta é escrita como está, sem curva
const scene = new THREE.Scene();
scene.fog=new THREE.FogExp2(0x0d0d0d,.05);
const camera = new THREE.PerspectiveCamera(62, innerWidth/innerHeight, 0.05, 120);

export {canvas, renderer, scene, camera};
