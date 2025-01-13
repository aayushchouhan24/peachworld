import './styles.css'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { EffectComposer, RenderPass, BloomEffect, EffectPass, HueSaturationEffect, BrightnessContrastEffect, VignetteEffect, ToneMappingEffect, SMAAEffect } from 'postprocessing'
import { Water } from 'three/examples/jsm/objects/Water2'
import gsap from 'gsap'
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js'
import ScrollTrigger from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

class ThreeScene {
  constructor() {
    this.canvasContainer = document.querySelector('.canvasContainer')
    this.initScene()
    this.initCamera()
    this.initRenderer()
    this.initEffects()
    this.initLoaders()
    this.initWater()
    this.initLighting()
    this.handleResize()
    this.animate()
    this.initControls()
  }

  initScene() {
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color("#e0d2ce")
    this.scene.fog = new THREE.Fog("#e0d2ce", 10, 80)

    new EXRLoader().load('/hd.exr', (texture) => {
      texture.mapping = THREE.EquirectangularReflectionMapping
      this.scene.environment = texture
      this.scene.environmentIntensity = 0.15
    })
  }

  initCamera() {
    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 1000)
    this.camera.position.set(0, 1.5, 58.2)
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.setPixelRatio(window.devicePixelRatio)
    this.renderer.shadowMap.enabled = true
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.LinearToneMapping
    this.canvasContainer.appendChild(this.renderer.domElement)
  }


  initEffects() {
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))

    const bloomEffect = new BloomEffect({ intensity: 0.13, radius: 2, blendFunction: 28, luminanceSmoothing: 0.025, luminanceThreshold: 0.9 })
    const hueSaturationEffect = new HueSaturationEffect({ hue: 0.0, saturation: 0.29, blendFunction: 23 })
    const brightnessContrastEffect = new BrightnessContrastEffect({ brightness: 0.05, contrast: 0.05 })
    const vignetteEffect = new VignetteEffect({ eskil: false, offset: 0.5, darkness: 0.5, blendFunction: 23 })
    const toneMappingEffect = new ToneMappingEffect({ mode: 6, exposure: 1, middleGrey: 0.6, whitePoint: 4, minLuminance: 0.01, blendFunction: 23, adaptationRate: 1, averageLuminance: 1 })
    const smaaEffect = new SMAAEffect({ preset: 2, edgeDetectionMode: 2, edgeDetectionThreshold: 0.05, predicationMode: 1, predicationScale: 2, predicationStrength: 0.4, predicationThreshold: 0.01, blendFunction: 23 })

    this.composer.addPass(new EffectPass(this.camera,
      bloomEffect,
      hueSaturationEffect,
      brightnessContrastEffect,
      vignetteEffect,
      // toneMappingEffect,
      smaaEffect
    ))
  }

  initLoaders() {
    const manager = new THREE.LoadingManager()
    const lenis = new Lenis({ autoRaf: true })


    const progressElement = document.querySelector('.loading-bar-text')
    const progressCircle = document.querySelector('.progressCircle')
    const loadingWrap = document.querySelector('.loading-wrap')
    const music = document.querySelector('.music')
    const musicAudio = document.querySelector('#music')

    music.addEventListener('click', () => {
      music.classList.toggle('active')
      musicAudio.paused ? musicAudio.play() : musicAudio.pause()
    })

    manager.onProgress = function (url, itemsLoaded, itemsTotal) {
      const progress = Math.round((itemsLoaded / itemsTotal) * 100)
      progressElement.textContent = progress + '%'
      progressCircle.style.strokeDashoffset = 251.2 * (1 - progress / 100)
    }

    manager.onLoad = () => {
      setTimeout(() => {
        loadingWrap.style.opacity = 0
        setTimeout(() => loadingWrap.remove(), 300)
        this.canvasContainer.style.display = 'block'
      }, 100)
    }

    this.textureLoader = new THREE.TextureLoader(manager)
    this.loader = new GLTFLoader(manager)
    this.draco = new DRACOLoader(manager)
    this.draco.setDecoderConfig({ type: 'js' })
    this.draco.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/')
    this.loader.setDRACOLoader(this.draco)

    const video = document.createElement('video')
    video.src = '/gradient.mp4'
    video.loop = true
    video.muted = true
    video.play()

    // Create a video texture
    const videoTexture = new THREE.VideoTexture(video)
    videoTexture.colorSpace = THREE.SRGBColorSpace


    this.loader.load('/model.glb', (gltf) => {
      gltf.scene.traverse((child) => child.isMesh && (child.castShadow = child.receiveShadow = true))
      this.scene.add(gltf.scene)
    })

    this.loader.load('/whale.glb', (gltf) => {
      gltf.scene.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = child.receiveShadow = true
          child.material.map = videoTexture
        }
      })

      this.whale = gltf.scene
      this.whale.scale.set(0.6, 0.6, 0.6)
      this.whale.position.set(-21.1329658911047, 5.48389256366853, 11.2192641007076)
      this.whale.rotation.set(0.03180799183106, 71.2241788529433, 0)
      this.scene.add(this.whale)

      this.whaleMixer = new THREE.AnimationMixer(gltf.scene)
      gltf.animations.forEach((clip) => {
        this.whaleMixer.clipAction(clip).play()
      })
    })
  }

  initWater() {
    const BL = "https://files.staging.peachworlds.com/static/textures/"
    this.water = new Water(new THREE.PlaneGeometry(1, 1, 1, 1), {
      color: new THREE.Color("#ffdee7"),
      flowSpeed: 0.012,
      textureHeight: 512,
      textureWidth: 512,
      flowDirection: new THREE.Vector2(0.9999, 0.0156),
      reflectivity: 0.707,
      scale: 1.01,
      normalMap0: this.textureLoader.load(`${BL}WaterNormalData1.jpg`),
      normalMap1: this.textureLoader.load(`${BL}WaterNormalData2.jpg`),
      useRefraction: true,
    })
    this.water.rotation.x = -Math.PI / 2
    this.water.position.set(0, 0, -55)
    this.water.scale.set(200, 200, 200)
    this.water.castShadow = true
    this.water.receiveShadow = true
    this.scene.add(this.water)
  }

  initLighting() {
    this.scene.add(new THREE.AmbientLight("#feefef", 1.88))

    const spotLight = new THREE.SpotLight("#ffffff", 7.92, 100, 0, 0.52, 0.9)
    spotLight.position.set(3.93, 2.97, 5.44)
    spotLight.castShadow = true
    spotLight.shadow.mapSize.set(1024, 1024)
    this.scene.add(spotLight)

    const lights = [
      { parms: ["#fde0ea", 3.14, 2, 20], position: [5.43, 9.2, 12.29], castShadow: true },
      { parms: ["#fee8f0", 4, 0, 52.92], position: [26.6, 10.53, 9.81], castShadow: false },
      { parms: ["#fefefe", 1.35, 3.42, 76.83], position: [51.22, 45.63, 6.82], castShadow: true },
      { parms: ["#f8c9c9", 0.63, 4.4, 86.58], position: [18.72, 9.96, -4.21], castShadow: true },
      { parms: ["#ffffff", 2.39, 2.24, 20], position: [4.81, 3.93, 50.32], castShadow: true },
    ]

    lights.forEach(({ parms, position, castShadow }) => {
      const light = new THREE.PointLight(...parms)
      light.position.set(...position)
      light.castShadow = castShadow
      light.shadow.mapSize.set(1024, 1024)
      this.scene.add(light)
    })
  }

  handleResize() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(window.innerWidth, window.innerHeight)
      this.composer.setSize(window.innerWidth, window.innerHeight)
    }, false)
  }


  animate() {
    const clock = new THREE.Clock()
    const render = () => {
      requestAnimationFrame(render)
      const delta = clock.getDelta()
      this.composer.render(delta)
      if (this.whaleMixer) this.whaleMixer.update(delta)
    }
    render()
  }

  initControls() {
    const positionVector = new THREE.Vector2()
    const easingDuration = 0.3

    const animateX = gsap.quickTo(positionVector, "x", {
      ease: "power2.out",
      duration: easingDuration
    })

    window.addEventListener("mousemove", (event) => {
      const rect = this.canvasContainer.getBoundingClientRect()
      const normalizedX = THREE.MathUtils.clamp((event.clientX - rect.x) / rect.width, 0, 1)
      const normalizedY = THREE.MathUtils.clamp((event.clientY - rect.y) / rect.height, 0, 1)
      animateX(2 * normalizedX - 1)
      animateY(2 * -normalizedY + 1)
    })

    const animateY = gsap.quickTo(positionVector, "y", {
      ease: "power2.out",
      duration: easingDuration,
      onUpdate: () => {
        this.camera.rotation.order = "YXZ"
        this.camera.rotation.set(positionVector.y * .03, -positionVector.x * .03, 0)
      }
    })

    const scroller = document.querySelector('.scroller')
    const targetPosition = new THREE.Vector3(0, 1.5, 58.2)
    const whaleTargetPosition = new THREE.Vector3(-21.1363343059747, 5.48402458000101, 11.2187927340307)
    const whaleTargetRotation = new THREE.Euler(0, 71.2241788529433, 0)
    const dampingFactor = 0.01

    const firstSection = document.querySelector('.first')
    const secondSection = document.querySelector('.second')
    const thirdSection = document.querySelector('.third')
    const fourthSection = document.querySelector('.fourth')

    gsap.to(targetPosition, {
      scrollTrigger: {
        trigger: scroller,
        start: "top top",
        end: "bottom top",
        scrub: true,
        onUpdate: (self) => {
          const progress = self.progress * 100
          if (progress <= 5.5) {
            const t = progress / 5.5
            targetPosition.set(0, THREE.MathUtils.lerp(1.5, 2.40019517159529, t), THREE.MathUtils.lerp(58, 48, t))
          } else if (progress <= 36) {
            const t = (progress - 5.5) / (36 - 5.5)
            targetPosition.set(0, 2.40019517159529, THREE.MathUtils.lerp(48, 40, t))
          } else {
            const t = (progress - 36) / (100 - 36)
            targetPosition.set(0, 2.40019517159529, THREE.MathUtils.lerp(40, 5, t))
          }

          if (progress >= 32.6 && progress <= 81.5) {
            const t = (progress - 32.6) / (81.5 - 32.6)
            whaleTargetPosition.set(
              THREE.MathUtils.lerp(-21.1363343059747, 16.6777508036203, t),
              THREE.MathUtils.lerp(5.48402458000101, 4.00199905018085, t),
              THREE.MathUtils.lerp(11.2187927340307, 16.5103914018038, t)
            )
            whaleTargetRotation.set(
              THREE.MathUtils.lerp(0, THREE.MathUtils.degToRad(357.078969394953), t),
              this.whale?.rotation.y,
              this.whale?.rotation.z
            )
          }

          if (progress < 2) {
            firstSection.classList.remove('hidden')
          } else {
            firstSection.classList.add('hidden')
          }
          if (progress > 12 && progress < 30) {
            secondSection.classList.remove('hidden')
          } else {
            secondSection.classList.add('hidden')
          }
          if (progress > 35 && progress < 60) {
            thirdSection.classList.remove('hidden')
          } else {
            thirdSection.classList.add('hidden')
          }
          if (progress > 65 && progress < 80) {
            fourthSection.classList.remove('hidden')
          } else {
            fourthSection.classList.add('hidden')
          }



        }
      }
    })

    const updateCameraPosition = () => {
      this.camera.position.lerp(targetPosition, dampingFactor)
      if (this.whale) {
        this.whale.position.lerp(whaleTargetPosition, dampingFactor)
        this.whale.rotation.x = THREE.MathUtils.lerp(this.whale.rotation.x, whaleTargetRotation.x, dampingFactor)
      }
      requestAnimationFrame(updateCameraPosition)
    }

    updateCameraPosition()
  }

}


new ThreeScene()