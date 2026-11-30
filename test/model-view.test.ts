import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { FleetlessError, type DatapointEvent } from '@fleetless/sdk'
import { LoadingManager, Mesh, Object3D, Vector3 } from 'three'
import ModelView from '~/components/robot/ModelView.client.vue'
import { RobotSheet, type RobotSheetContext } from '~/composables/useDatasheet'

const fake = vi.hoisted(() => ({
  renderer: null as null | Record<string, ReturnType<typeof vi.fn>>,
  makeRobot: () => new Object3D(),
  setJoint: vi.fn()
}))

const client = vi.hoisted(() => ({
  assets: { prepareUrdfScene: vi.fn() },
  datapoints: { subscribe: vi.fn() }
}))

mockNuxtImport('useFleetless', () => () => client)

vi.mock('three', async importOriginal => ({
  ...(await importOriginal<typeof import('three')>()),
  WebGLRenderer: vi.fn(function () {
    fake.renderer = {
      render: vi.fn(),
      setSize: vi.fn(),
      setPixelRatio: vi.fn(),
      dispose: vi.fn(),
      forceContextLoss: vi.fn()
    }
    return fake.renderer
  })
}))

vi.mock('urdf-loader', () => ({
  default: vi.fn(function () {
    return { parse: () => fake.makeRobot() }
  })
}))

const { WebGLRenderer } = await import('three')

const sheetContext = (): RobotSheetContext => ({
  sheet: ref(null),
  reload: async () => {},
  onError: async () => 'The request did not go through.'
})

const ROBOT_ID = '00000000-0000-4000-8000-000000000001'

const resources = (overrides = {}) => ({
  urdfText: '<robot name="r"/>',
  missing: [],
  dispose: vi.fn(),
  ...overrides
})

const mountView = (jointStates: boolean) => mountSuspended(ModelView, {
  props: { robotId: ROBOT_ID, jointStates },
  global: { provide: { [RobotSheet as symbol]: sheetContext() } }
})

beforeEach(() => {
  vi.clearAllMocks()
  // The render loop is a plain requestAnimationFrame chain; tests do not need it running.
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  fake.makeRobot = () => {
    const robot = new Object3D()
    return Object.assign(robot, { joints: { j1: { setJointValue: fake.setJoint } } })
  }
  fake.setJoint.mockClear()
})

describe('RobotModelView', () => {
  it('shows the notice when no URDF is synced, and subscribes to nothing', async () => {
    client.assets.prepareUrdfScene.mockRejectedValue(new FleetlessError('no_urdf_synced', 'no urdf'))
    const view = await mountView(true)
    await flushPromises()

    expect(view.find('[data-testid="robot-3d-empty"]').text()).toContain('docs.fleetless.dev/concepts/exposure/#urdf-meshes')
    expect(view.find('[data-testid="robot-3d-error"]').exists()).toBe(false)
    expect(view.find('[data-testid="robot-3d-canvas"]').attributes('data-state')).toBe('empty')
    expect(client.datapoints.subscribe).not.toHaveBeenCalled()
  })

  it('shows an error for any other refusal, not the notice', async () => {
    client.assets.prepareUrdfScene.mockRejectedValue(new FleetlessError('forbidden', 'no'))
    const view = await mountView(false)
    await flushPromises()

    expect(view.find('[data-testid="robot-3d-error"]').exists()).toBe(true)
    expect(view.find('[data-testid="robot-3d-empty"]').exists()).toBe(false)
    expect(view.find('[data-testid="robot-3d-canvas"]').attributes('data-state')).toBe('error')
  })

  it('releases the assets and creates no WebGL object when it leaves before they arrive', async () => {
    let arrive!: (value: ReturnType<typeof resources>) => void
    client.assets.prepareUrdfScene.mockReturnValue(new Promise((resolve) => {
      arrive = resolve
    }))
    const view = await mountView(false)
    view.unmount()

    const prepared = resources()
    arrive(prepared)
    await flushPromises()

    expect(prepared.dispose).toHaveBeenCalledOnce()
    expect(WebGLRenderer).not.toHaveBeenCalled()
  })

  it('moves the joints from joint_states and stops the subscription on unmount', async () => {
    const prepared = resources()
    client.assets.prepareUrdfScene.mockResolvedValue(prepared)
    const unsubscribe = vi.fn()
    let onEvent!: (event: DatapointEvent) => void
    client.datapoints.subscribe.mockImplementation((_robot: string, slug: string, handlers: { onEvent: typeof onEvent }) => {
      expect(slug).toBe('joint_states')
      onEvent = handlers.onEvent
      return { unsubscribe }
    })

    const view = await mountView(true)
    await flushPromises()
    expect(view.find('[data-testid="robot-3d-canvas"]').attributes('data-state')).toBe('rendered')

    onEvent({ value: { name: ['j1'], position: [0.7] } } as unknown as DatapointEvent)
    await flushPromises()

    expect(fake.setJoint).toHaveBeenCalledWith(0.7)
    expect(view.find('[data-testid="robot-3d"]').attributes('data-joints')).toBe('{"j1":0.7}')

    view.unmount()
    expect(unsubscribe).toHaveBeenCalledOnce()
    expect(prepared.dispose).toHaveBeenCalledOnce()
    expect(fake.renderer?.dispose).toHaveBeenCalledOnce()
  })

  it('does not subscribe without the joint_states grant', async () => {
    client.assets.prepareUrdfScene.mockResolvedValue(resources())
    await mountView(false)
    await flushPromises()

    expect(client.datapoints.subscribe).not.toHaveBeenCalled()
  })
})

// A Z_UP Collada file makes three's ColladaLoader turn its scene -90° about x to
// make it y-up. Inside a URDF link, which is z-up already, that would turn the
// mesh a second time. urdf-loader 0.13.1 resets every loaded mesh's rotation, so
// the mesh stands as written; ModelView relies on that and has no loadMeshCb of
// its own. This pins it against the real urdf-loader (fleetless/fleetless#1336).
const ZUP_TRIANGLE_DAE = `<?xml version="1.0" encoding="utf-8"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
  <asset><unit name="meter" meter="1"/><up_axis>Z_UP</up_axis></asset>
  <library_geometries>
    <geometry id="tri" name="tri">
      <mesh>
        <source id="tri-pos">
          <float_array id="tri-pos-array" count="9">0 0 0 1 0 0 0 0 1</float_array>
          <technique_common>
            <accessor source="#tri-pos-array" count="3" stride="3">
              <param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/>
            </accessor>
          </technique_common>
        </source>
        <vertices id="tri-vtx"><input semantic="POSITION" source="#tri-pos"/></vertices>
        <triangles count="1"><input semantic="VERTEX" source="#tri-vtx" offset="0"/><p>0 1 2</p></triangles>
      </mesh>
    </geometry>
  </library_geometries>
  <library_visual_scenes>
    <visual_scene id="scene"><node id="n"><instance_geometry url="#tri"/></node></visual_scene>
  </library_visual_scenes>
  <scene><instance_visual_scene url="#scene"/></scene>
</COLLADA>`

const ONE_LINK_URDF = `<robot name="r">
  <link name="base"><visual><geometry><mesh filename="package://r/tri.dae"/></geometry></visual></link>
</robot>`

describe('RobotModelView with the real urdf-loader', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('stands a Z_UP Collada mesh as written inside its link', async () => {
    const { default: RealURDFLoader } = await vi.importActual<typeof import('urdf-loader')>('urdf-loader')
    const manager = new LoadingManager()
    // ColladaLoader fetches the mesh through three's FileLoader; serve it from memory.
    const fetched: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
      fetched.push(request.url)
      return new Response(ZUP_TRIANGLE_DAE, { status: 200 })
    }))
    const loaded = new Promise<void>((resolve, reject) => {
      manager.onLoad = resolve
      manager.onError = url => reject(new Error(`${url} did not load`))
    })

    // The default mesh loader, as ModelView uses it: no loadMeshCb.
    const loader = new RealURDFLoader(manager)
    loader.packages = { r: '/meshes' }
    const robot = loader.parse(ONE_LINK_URDF)
    await loaded
    expect(fetched).toEqual([expect.stringMatching(/\/meshes\/tri\.dae$/)])
    robot.rotation.x = -Math.PI / 2 // as ModelView does: URDF is Z-up, three.js Y-up
    robot.updateMatrixWorld(true)

    const meshes: Mesh[] = []
    robot.traverse((node) => {
      if (node instanceof Mesh) meshes.push(node)
    })
    expect(meshes).toHaveLength(1)

    // The Collada scene ColladaLoader turned to y-up comes back unturned.
    let colladaScene: Object3D = meshes[0]!
    while (colladaScene.parent && colladaScene.parent.parent !== robot.links.base) colladaScene = colladaScene.parent
    for (const angle of [colladaScene.rotation.x, colladaScene.rotation.y, colladaScene.rotation.z]) expect(angle).toBeCloseTo(0)

    // Its vertex at link +z ends at world +y: up on screen, where URDF up belongs.
    const position = meshes[0]!.geometry.getAttribute('position')
    const tip = [0, 1, 2]
      .map(i => new Vector3().fromBufferAttribute(position, i).applyMatrix4(meshes[0]!.matrixWorld))
      .find(v => v.y > 0.5)
    expect(tip).toBeDefined()
    expect(tip!.x).toBeCloseTo(0)
    expect(tip!.y).toBeCloseTo(1)
    expect(tip!.z).toBeCloseTo(0)
  })
})
