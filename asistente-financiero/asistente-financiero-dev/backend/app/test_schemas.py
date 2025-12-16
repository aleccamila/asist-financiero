import pytest
from pydantic import ValidationError

from app.schemas import AnalysisRequest, PerfilUsuario


def test_analysis_request_valid_minimal_fields():
    req = AnalysisRequest(
        financialKnowledge="1",
        rut="1-9",
        name="Matias",
        age="30",
        occupation="Dev",
        monthlyIncome=1000,
        projectionType="realistic",
    )
    assert req.monthlyIncome == 1000
    assert req.additionalIncome == 0
    assert req.monthlySavingsGoal == 0


def test_analysis_request_rejects_negative_amounts():
    with pytest.raises(ValidationError):
        AnalysisRequest(
            financialKnowledge="1",
            rut="1-9",
            name="Matias",
            age="30",
            occupation="Dev",
            monthlyIncome=-1,  # inválido ge=0
            projectionType="realistic",
        )


def test_perfil_usuario_validates_ranges_and_required_fields():
    p = PerfilUsuario(
        usuario_id="u1",
        ingreso_mensual_neto=1000,
        tasa_ahorro_meta=0.2,
        gasto_fijo_vivienda=300,
        gasto_variable_alimentos=200,
        nivel_educacion_financiera=2,
    )
    assert p.tasa_ahorro_meta == 0.2
    assert p.nivel_educacion_financiera == 2


def test_perfil_usuario_rejects_invalid_level_and_negative():
    # nivel_educacion_financiera fuera de rango + negativo en gasto
    with pytest.raises(ValidationError):
        PerfilUsuario(
            usuario_id="u1",
            ingreso_mensual_neto=1000,
            tasa_ahorro_meta=0.2,
            gasto_fijo_vivienda=-1,  # inválido ge=0
            gasto_variable_alimentos=200,
            nivel_educacion_financiera=99,  # inválido le=3
        )
