import numpy as np
from scipy.integrate import solve_ivp
from .flow import flow_field

def integrate_trajectory(flow_func, y0, t_span, args=(), num_points=1000):
    """Integrates a particle trajectory using solve_ivp for arbitrary dimensions."""
    t_eval = np.linspace(t_span[0], t_span[1], num_points)
    sol = solve_ivp(flow_func, t_span, y0, args=args, 
                    t_eval=t_eval, method='RK45')
    return sol
