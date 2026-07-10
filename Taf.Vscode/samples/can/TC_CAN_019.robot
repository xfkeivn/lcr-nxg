*** Settings ***
    Documentation        验证 gateway.dbc 中 SteerMsg.SteerSpeed（转向角速度）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN SteerMsg.SteerSpeed 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 SteerMsg.SteerSpeed（转向角速度）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_019] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / SteerMsg (0x103)
    [Teardown]    Log    [TC_CAN_019] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.SteerMsg.SteerSpeed
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.SteerMsg}    ${CAN.Gateway.SteerMsg.SteerSpeed}    >= 0
    Log    CAN.Gateway.SteerMsg.SteerSpeed 断言通过: >= 0

*** Keywords ***
