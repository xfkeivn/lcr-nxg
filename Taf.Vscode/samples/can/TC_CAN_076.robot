*** Settings ***
    Documentation        验证 gateway.dbc 中 ESPMsg.LatAccel（横向加速度）信号值 >= -20
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ESPMsg.LatAccel 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ESPMsg.LatAccel（横向加速度）信号值 >= -20
    [Setup]    Run Keywords    Log    [TC_CAN_076] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ESPMsg (0x111)
    [Teardown]    Log    [TC_CAN_076] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ESPMsg.LatAccel
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ESPMsg}    ${CAN.Gateway.ESPMsg.LatAccel}    >= -20
    Log    CAN.Gateway.ESPMsg.LatAccel 断言通过: >= -20

*** Keywords ***
