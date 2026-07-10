*** Settings ***
    Documentation        验证 gateway.dbc 中 GatewayStatus.ErrorFlag（错误标志）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN GatewayStatus.ErrorFlag 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 GatewayStatus.ErrorFlag（错误标志）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_007] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / GatewayStatus (0x200)
    [Teardown]    Log    [TC_CAN_007] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.GatewayStatus.ErrorFlag
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.GatewayStatus}    ${CAN.Gateway.GatewayStatus.ErrorFlag}    >= 0
    Log    CAN.Gateway.GatewayStatus.ErrorFlag 断言通过: >= 0

*** Keywords ***
