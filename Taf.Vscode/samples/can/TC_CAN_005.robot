*** Settings ***
    Documentation        验证 gateway.dbc 中 GatewayStatus.GatewayReady（网关就绪标志）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN GatewayStatus.GatewayReady 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 GatewayStatus.GatewayReady（网关就绪标志）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_005] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / GatewayStatus (0x200)
    [Teardown]    Log    [TC_CAN_005] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.GatewayStatus.GatewayReady
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.GatewayStatus}    ${CAN.Gateway.GatewayStatus.GatewayReady}    >= 0
    Log    CAN.Gateway.GatewayStatus.GatewayReady 断言通过: >= 0

*** Keywords ***
