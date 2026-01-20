import numpy as np

def flow_field(t, state, drift_type='constant'):
    """Defines the velocity field in (u, v) space."""
    u, v = state
    du_dt = 1.0
    if drift_type == 'constant':
        dv_dt = 0.0
    elif drift_type == 'sinusoidal':
        dv_dt = 0.1 * np.sin(u)
    else:
        dv_dt = 0.0
    return [du_dt, dv_dt]
