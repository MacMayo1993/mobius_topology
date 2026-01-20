import numpy as np

def hopf_fibration_flow(t, state):
    """
    Flow field based on Hopf fibration S³ → S².
    Projects to ℝ³ with interesting linking structure.
    """
    x, y, z = state
    # Stereographic projection from S³
    r2 = x**2 + y**2 + z**2
    denom = 1 + r2
    
    # Velocity field with helical linking
    u = (-2*y + 2*x*z) / denom
    v = (2*x + 2*y*z) / denom
    w = (z**2 + x**2 + y**2 - 1) / denom
    
    return [u, v, w]

def dna_vortex_flow(t, state, h=1.0, R=1.0):
    """
    Double helix vortex structure.
    h = pitch, R = radius
    """
    x, y, z = state
    # Convert to cylindrical
    r = np.sqrt(x**2 + y**2)
    theta = np.arctan2(y, x)
    
    # Helical flow
    u_r = -0.1 * (r - R) # Stable radius drift
    u_theta = 1.0  # azimuthal rotation
    u_z = h / (2 * np.pi)  # vertical drift
    
    # Back to Cartesian
    u = u_r * np.cos(theta) - u_theta * np.sin(theta)
    v = u_r * np.sin(theta) + u_theta * np.cos(theta)
    w = u_z
    
    return [u, v, w]
